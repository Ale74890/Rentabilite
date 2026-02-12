import React, { useState, useEffect, useCallback, ChangeEvent, useMemo, useRef } from 'react';
import { Chantier, ProjectType, ProjectStatus, Costs, Material, Document, MaintenanceTaskType, MaintenancePrestation } from '../types';
import { X, Save, Trash2, FileDown, PlusCircle, PackageSearch, Info, Euro, Clock, Target, FileText, AlertTriangle, Check, Briefcase, Tractor, Layers, Pencil, BarChart3, TrendingUp, TrendingDown } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { useSettings } from '../contexts/SettingsContext';

interface ProjectFormProps {
    project: Chantier | null;
    isOpen: boolean;
    onClose: () => void;
    onSave: (projectData: any) => void;
}



const InputField: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { label: string }> = ({ label, ...props }) => (
    <div>
        <label htmlFor={props.name} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{label}</label>
        <input id={props.name} {...props} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 transition-colors dark:text-white" />
    </div>
);

const SelectField: React.FC<React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }> = ({ label, children, ...props }) => (
    <div>
        <label htmlFor={props.name} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{label}</label>
        <select id={props.name} {...props} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 transition-colors dark:text-white">
            {children}
        </select>
    </div>
);

const TextAreaField: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }> = ({ label, ...props }) => (
    <div>
        <label htmlFor={props.name} className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{label}</label>
        <textarea id={props.name} {...props} rows={4} className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 transition-colors dark:text-white" />
    </div>
);

const ProjectForm: React.FC<ProjectFormProps> = ({ project, isOpen, onClose, onSave }) => {
    const { settings } = useSettings();

    // Default project state moved inside component to access settings
    const emptyProject: Omit<Chantier, 'id'> = useMemo(() => ({
        client: '', adresse: '', dateDebut: '', dateFin: '',
        type: ProjectType.Creation, techniciens: [], status: ProjectStatus.InProgress,
        costs: {
            heuresPrevues: 0,
            heuresReellesTechnicien: 0,
            tauxHoraireTechnicien: settings.tauxHoraireTechnicien,
            heuresReellesApprenti: 0,
            tauxHoraireApprenti: settings.tauxHoraireApprenti,
            location: 0,
            transport: settings.coutTransportUnitaire,
            nombreTransports: 1,
            fraisGeneraux: 0,
            sousTraitance: 0,
            useKubota: false
        },
        materials: [],
        documents: [],
        margePrevionnelle: 30, chiffreAffaires: 0,
        observations: '',
        maintenanceTasks: []
    }), [settings]);

    const [formData, setFormData] = useState<Chantier | Omit<Chantier, 'id'>>(project || emptyProject);
    const [techniciensStr, setTechniciensStr] = useState(project?.techniciens.join(', ') || '');
    const [isExporting, setIsExporting] = useState(false);

    const printRef = useRef<HTMLDivElement>(null);
    const isEditMode = !!project;

    const calculations = useMemo(() => {
        const coutMainOeuvre =
            (formData.costs.heuresReellesTechnicien * formData.costs.tauxHoraireTechnicien) +
            (formData.costs.heuresReellesApprenti * formData.costs.tauxHoraireApprenti);

        const coutMateriaux = formData.materials.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);

        // Calcul Kubota si coché
        const coutKubota = formData.costs.useKubota ? (formData.costs.heuresReellesTechnicien * settings.coutHoraireKubota) : 0; // Estimation simple: on prend les heures tech comme base d'usage machine pour l'instant si coché, ou on ajoute un champ dédié ? Pour l'instant restons simple mais utilisons le setting.
        // Wait, the original code didn't calculate Kubota cost in "coutAutres" explicitly, it was just a flag?
        // Let's check original. Original: "useKubota: boolean". 
        // Logic: "Indicateur de charge matérielle". It seems it wasn't added to cost?
        // Let's check useProjects.ts.
        // It was inside "coutTotal" calculation as... wait, it wasn't.
        // "coutTotal = ... + chantier.costs.location + ..."
        // I will add it if the user wants "Forfait Kubota".

        const coutAutres =
            (formData.costs.location || 0) +
            (formData.costs.transport || 0) +
            (formData.costs.fraisGeneraux || 0) +
            (formData.costs.sousTraitance || 0);

        const coutTotal = coutMainOeuvre + coutMateriaux + coutAutres;
        const margeBrute = (formData.chiffreAffaires || 0) - coutTotal;
        const rentabilite = (formData.chiffreAffaires || 0) > 0 ? (margeBrute / formData.chiffreAffaires) * 100 : 0;
        const totalHeures = formData.costs.heuresReellesTechnicien + formData.costs.heuresReellesApprenti;

        // Variance calculée uniquement si des heures ont été prévues
        const varianceHeures = formData.costs.heuresPrevues > 0 ? totalHeures - formData.costs.heuresPrevues : 0;

        let recommendations: { task: string, suggestedPrice: number }[] = [];
        if (formData.type === ProjectType.Maintenance && formData.maintenanceTasks && formData.maintenanceTasks.length > 0) {
            const totalHoursTasks = formData.maintenanceTasks.reduce((sum, t) => sum + t.heures, 0);
            const targetRevenue = coutTotal / (1 - (settings.objectifRentabilite / 100)); // Use settings.objectifRentabilite
            recommendations = formData.maintenanceTasks.map(t => ({
                task: t.type === MaintenanceTaskType.Libre ? (t.label || 'Tâche personnalisée') : t.type,
                suggestedPrice: totalHoursTasks > 0 ? (t.heures / totalHoursTasks) * targetRevenue : 0
            }));
        }

        return {
            coutMainOeuvre,
            coutMateriaux,
            coutAutres,
            coutTotal,
            margeBrute,
            rentabilite: parseFloat(rentabilite.toFixed(2)),
            varianceHeures,
            totalHeures,
            recommendations
        };
    }, [formData, settings]);

    useEffect(() => {
        if (isOpen) {
            // If creating new (no project), use emptyProject which has defaults from settings
            const currentData = project ? { ...project } : { ...emptyProject };
            // If it's a new project, ensure we use the CURRENT settings for default rates, 
            // but if we are editing, we keep the saved rates? 
            // Usually valid to keep saved rates to preserve history, but for new projects use new rates.
            // The logic above does exactly that.

            setFormData(currentData);
            setTechniciensStr(currentData.techniciens?.join(', ') || '');
        }
    }, [project, isOpen, emptyProject]);

    const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type, checked } = e.target as HTMLInputElement;
        const val = type === 'checkbox' ? checked : (type === 'number' ? parseFloat(value) || 0 : value);

        if (name.includes('.')) {
            const [parent, child] = name.split('.');
            setFormData(prev => ({
                ...prev,
                [parent]: {
                    ...(prev as any)[parent],
                    [child]: val
                }
            }));
        } else {
            setFormData(prev => ({ ...prev, [name]: val }));
        }
    };

    const handleTaskChange = (index: number, field: 'heures' | 'label', value: string) => {
        const newTasks = [...(formData.maintenanceTasks || [])];
        const updatedTask = { ...newTasks[index] };
        if (field === 'heures') updatedTask.heures = parseFloat(value) || 0;
        if (field === 'label') updatedTask.label = value;
        newTasks[index] = updatedTask;
        setFormData(prev => ({ ...prev, maintenanceTasks: newTasks }));
    };

    const addTask = (type: MaintenanceTaskType) => {
        if (type !== MaintenanceTaskType.Libre && formData.maintenanceTasks?.find(t => t.type === type)) return;
        setFormData(prev => ({
            ...prev,
            maintenanceTasks: [...(prev.maintenanceTasks || []), {
                type,
                heures: 0,
                label: type === MaintenanceTaskType.Libre ? '' : undefined
            }]
        }));
    };

    const handleMaterialChange = (index: number, e: ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        const newMaterials = [...formData.materials];
        const mat = { ...newMaterials[index] };
        if (name === 'name') mat.name = value;
        else (mat as any)[name] = parseFloat(value) || 0;
        newMaterials[index] = mat;
        setFormData(prev => ({ ...prev, materials: newMaterials }));
    };

    const exportToPDF = useCallback(async () => {
        if (!printRef.current) return;
        setIsExporting(true);
        await new Promise(resolve => setTimeout(resolve, 800));
        try {
            const canvas = await html2canvas(printRef.current, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
            const imgData = canvas.toDataURL('image/jpeg', 1.0);
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
            pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`Expertise_Rentabilite_${formData.client.replace(/\s+/g, '_')}.pdf`);
        } catch (error) {
            console.error(error);
        } finally {
            setIsExporting(false);
        }
    }, [formData.client]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const finalData = { ...formData, ...calculations, techniciens: techniciensStr.split(',').map(t => t.trim()).filter(Boolean) };
        onSave(finalData);
        onClose();
    };

    if (!isOpen) return null;

    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);

    const handleAIAnalysis = async () => {
        if (!settings.geminiApiKey) {
            alert("Veuillez configurer votre clé API Gemini dans les paramètres.");
            return;
        }
        setIsAnalyzing(true);
        setAiAnalysis(null);
        try {
            const { analyzeProject } = await import('../services/aiService');
            const analysis = await analyzeProject(settings.geminiApiKey, formData as Chantier);
            setAiAnalysis(analysis);
        } catch (error) {
            alert(error instanceof Error ? error.message : "Une erreur est survenue lors de l'analyse.");
        } finally {
            setIsAnalyzing(false);
        }
    };

    const hasBudgetHours = formData.costs.heuresPrevues > 0;
    const isVarianceBad = hasBudgetHours && calculations.varianceHeures > 0;
    const isRentabilityBad = calculations.rentabilite < settings.objectifRentabilite;

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex justify-center items-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-7xl max-h-[95vh] flex flex-col relative overflow-hidden animate-in zoom-in duration-300">

                {isExporting && (
                    <div className="absolute inset-0 bg-white/95 dark:bg-gray-800/95 z-[200] flex flex-col items-center justify-center">
                        <div className="w-16 h-16 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mb-4"></div>
                        <p className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tighter">Édition du rapport PDF...</p>
                    </div>
                )}

                <header className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 z-10 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-primary-600 rounded-xl shadow-lg shadow-primary-500/20">
                            <BarChart3 className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black tracking-tight">{isEditMode ? 'ANALYSE DE RENTABILITÉ' : 'NOUVELLE ÉTUDE'}</h2>
                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{formData.client || 'Client non défini'}</p>
                        </div>
                    </div>
                    <div className="flex items-center space-x-3">
                        <button
                            onClick={handleAIAnalysis}
                            disabled={isAnalyzing}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-purple-600 text-white hover:bg-purple-700 transition font-bold shadow-xl active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Analyser avec Gemini AI"
                        >
                            {isAnalyzing ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <Briefcase className="w-5 h-5" />
                            )}
                            <span>Analyser IA</span>
                        </button>
                        <button type="button" onClick={exportToPDF} className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gray-900 text-white hover:bg-black transition font-bold shadow-xl active:scale-95">
                            <FileDown className="w-5 h-5" />
                            <span>Rapport PDF</span>
                        </button>
                        <button onClick={onClose} className="p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition text-gray-500"><X className="w-6 h-6" /></button>
                    </div>
                </header>

                <div className="overflow-y-auto flex-grow bg-gray-50 dark:bg-gray-900">
                    <div className="p-8 space-y-8">

                        {/* KPI SECTION DYNAMIQUE */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 relative overflow-hidden group">
                                <p className="text-[10px] font-black text-gray-400 uppercase mb-2">CA Total HT</p>
                                <p className="text-3xl font-black text-gray-900 dark:text-white">{(formData.chiffreAffaires || 0).toLocaleString('fr-FR')} €</p>
                                <Euro className="absolute -right-2 -bottom-2 w-16 h-16 text-gray-100 dark:text-gray-700 group-hover:scale-110 transition-transform" />
                            </div>

                            <div className={`p-6 rounded-2xl shadow-sm border transition-colors ${isRentabilityBad ? 'bg-red-50 dark:bg-red-900/20 border-red-200' : 'bg-green-50 dark:bg-green-900/20 border-green-200'}`}>
                                <p className={`text-[10px] font-black uppercase mb-2 ${isRentabilityBad ? 'text-red-700' : 'text-green-700'}`}>Rentabilité (%)</p>
                                <div className="flex items-center gap-2">
                                    <p className={`text-3xl font-black ${isRentabilityBad ? 'text-red-900 dark:text-red-300' : 'text-green-900 dark:text-green-300'}`}>{calculations.rentabilite}%</p>
                                    {isRentabilityBad ? <TrendingDown className="w-6 h-6 text-red-500" /> : <TrendingUp className="w-6 h-6 text-green-500" />}
                                </div>
                                <div className="mt-2 w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
                                    <div className={`h-full transition-all duration-500 ${isRentabilityBad ? 'bg-red-500' : 'bg-green-500'}`} style={{ width: `${Math.min(Math.abs(calculations.rentabilite), 100)}%` }}></div>
                                </div>
                            </div>

                            <div className={`p-6 rounded-2xl shadow-sm border transition-colors ${isVarianceBad ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-200' : 'bg-blue-50 dark:bg-blue-900/20 border-blue-200'}`}>
                                <p className={`text-[10px] font-black uppercase mb-2 ${isVarianceBad ? 'text-orange-700' : 'text-blue-700'}`}>Dérive Heures (h)</p>
                                <div className="flex items-center gap-2">
                                    <p className={`text-3xl font-black ${isVarianceBad ? 'text-orange-900 dark:text-orange-300' : 'text-blue-900 dark:text-blue-300'}`}>
                                        {hasBudgetHours ? (calculations.varianceHeures > 0 ? `+${calculations.varianceHeures}` : calculations.varianceHeures) : '0'}h
                                    </p>
                                    {isVarianceBad ? <AlertTriangle className="w-6 h-6 text-orange-500" /> : <Check className="w-6 h-6 text-blue-500" />}
                                </div>
                                <p className="text-[10px] mt-1 font-bold text-gray-500 uppercase">Cible : {hasBudgetHours ? `${formData.costs.heuresPrevues}h` : 'Non défini'}</p>
                            </div>

                            <div className="bg-indigo-600 p-6 rounded-2xl shadow-lg text-white relative overflow-hidden group">
                                <p className="text-[10px] font-black text-indigo-100 uppercase mb-2">Recommandation Pricing</p>
                                <p className="text-3xl font-black">{(calculations.coutTotal / 0.7).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} €</p>
                                <Target className="absolute -right-2 -bottom-2 w-16 h-16 text-indigo-500 opacity-50 group-hover:rotate-12 transition-transform" />
                            </div>
                        </div>

                        <form id="project-form" onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8 pb-12">
                            <div className="lg:col-span-2 space-y-8">
                                <section className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                                    <h3 className="text-lg font-black flex items-center gap-2 mb-6 uppercase tracking-tight">
                                        <Info className="w-5 h-5 text-primary-600" /> Profil du Projet
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <InputField label="Client" name="client" value={formData.client} onChange={handleChange} required />
                                        <InputField label="Localisation" name="adresse" value={formData.adresse} onChange={handleChange} required />
                                        <InputField label="CA HT Facturé (€)" name="chiffreAffaires" type="number" value={formData.chiffreAffaires} onChange={handleChange} required />
                                        <SelectField label="Type de Chantier" name="type" value={formData.type} onChange={handleChange}>
                                            {Object.values(ProjectType).map(t => <option key={t} value={t}>{t}</option>)}
                                        </SelectField>
                                        <InputField label="Date début" name="dateDebut" type="date" value={formData.dateDebut} onChange={handleChange} required />
                                        <InputField label="Équipe Assignée" name="techniciens" value={techniciensStr} onChange={(e) => setTechniciensStr(e.target.value)} placeholder="Jean, Marc..." />
                                    </div>
                                </section>

                                {formData.type === ProjectType.Maintenance && (
                                    <section className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 animate-in fade-in slide-in-from-left-4">
                                        <div className="flex justify-between items-center mb-6">
                                            <h3 className="text-lg font-black flex items-center gap-2 uppercase tracking-tight">
                                                <Layers className="w-5 h-5 text-blue-500" /> Détail Prestations
                                            </h3>
                                        </div>
                                        <div className="flex flex-wrap gap-2 mb-6">
                                            {Object.values(MaintenanceTaskType).map(taskType => (
                                                <button key={taskType} type="button" onClick={() => addTask(taskType)} className={`px-4 py-2 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${taskType === MaintenanceTaskType.Libre ? 'bg-orange-100 text-orange-700 hover:bg-orange-200' : 'bg-gray-100 dark:bg-gray-700 hover:bg-primary-600 hover:text-white'}`}>
                                                    {taskType === MaintenanceTaskType.Libre ? <Pencil className="w-3.5 h-3.5" /> : <PlusCircle className="w-3.5 h-3.5" />}
                                                    {taskType.toUpperCase()}
                                                </button>
                                            ))}
                                        </div>
                                        <div className="space-y-3">
                                            {(formData.maintenanceTasks || []).map((task, idx) => (
                                                <div key={`${task.type}-${idx}`} className="flex items-center gap-4 bg-gray-50 dark:bg-gray-900/30 p-4 rounded-xl border border-gray-100 dark:border-gray-800 group">
                                                    <div className="flex-grow">
                                                        {task.type === MaintenanceTaskType.Libre ? (
                                                            <input type="text" value={task.label || ''} onChange={(e) => handleTaskChange(idx, 'label', e.target.value)} placeholder="Nom de la prestation..." className="w-full bg-transparent border-none p-0 text-sm font-black focus:ring-0" />
                                                        ) : (
                                                            <span className="font-black text-xs uppercase text-gray-700 dark:text-gray-300 tracking-wider">{task.type}</span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <input type="number" value={task.heures} onChange={(e) => handleTaskChange(idx, 'heures', e.target.value)} className="w-24 px-3 py-2 rounded-xl border-gray-200 dark:bg-gray-800 dark:border-gray-700 text-sm font-black text-center" />
                                                        <span className="text-[10px] text-gray-400 font-black uppercase">Heures</span>
                                                    </div>
                                                    <button type="button" onClick={() => setFormData(prev => ({ ...prev, maintenanceTasks: prev.maintenanceTasks?.filter((_, i) => i !== idx) }))} className="text-gray-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 className="w-5 h-5" /></button>
                                                </div>
                                            ))}
                                        </div>
                                    </section>
                                )}

                                <section className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                                    <div className="flex justify-between items-center mb-6">
                                        <h3 className="text-lg font-black flex items-center gap-2 uppercase tracking-tight">
                                            <PackageSearch className="w-5 h-5 text-purple-500" /> Fournitures & Matériaux
                                        </h3>
                                    </div>
                                    <div className="space-y-3">
                                        {formData.materials.map((m, idx) => (
                                            <div key={m.id} className="grid grid-cols-12 gap-4 items-center bg-gray-50 dark:bg-gray-900/20 p-3 rounded-xl border border-gray-100 dark:border-gray-800">
                                                <input className="col-span-6 px-4 py-2 rounded-xl border-gray-200 dark:bg-gray-800 dark:border-gray-700 text-sm font-bold" placeholder="Désignation" name="name" value={m.name} onChange={(e) => handleMaterialChange(idx, e)} />
                                                <input className="col-span-2 px-3 py-2 rounded-xl border-gray-200 dark:bg-gray-800 dark:border-gray-700 text-sm text-center font-bold" type="number" name="quantity" value={m.quantity} onChange={(e) => handleMaterialChange(idx, e)} />
                                                <input className="col-span-3 px-3 py-2 rounded-xl border-gray-200 dark:bg-gray-800 dark:border-gray-700 text-sm text-right font-bold" type="number" name="unitPrice" value={m.unitPrice} onChange={(e) => handleMaterialChange(idx, e)} />
                                                <button type="button" onClick={() => setFormData(prev => ({ ...prev, materials: prev.materials.filter((_, i) => i !== idx) }))} className="col-span-1 text-gray-300 hover:text-red-500 flex justify-center"><Trash2 className="w-5 h-5" /></button>
                                            </div>
                                        ))}
                                        <button type="button" onClick={() => setFormData(prev => ({ ...prev, materials: [...prev.materials, { id: Date.now().toString(), name: '', quantity: 1, unitPrice: 0 }] }))} className="w-full py-4 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-2xl text-gray-400 hover:text-primary-600 hover:border-primary-500 transition text-sm font-black uppercase tracking-widest">+ Ajouter un article</button>
                                    </div>
                                </section>
                            </div>

                            <div className="space-y-8">
                                <section className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                                    <h3 className="text-lg font-black flex items-center gap-2 mb-6 uppercase tracking-tight">
                                        <Clock className="w-5 h-5 text-blue-500" /> Gestion du Temps
                                    </h3>
                                    <div className="space-y-4">
                                        <InputField label="Heures Prévues (Optionnel)" name="costs.heuresPrevues" type="number" value={formData.costs.heuresPrevues} onChange={handleChange} />
                                        <div className="pt-4 border-t border-gray-100 dark:border-gray-700 space-y-4">
                                            <InputField label="Heures Réelles Techniciens" name="costs.heuresReellesTechnicien" type="number" step="0.5" value={formData.costs.heuresReellesTechnicien} onChange={handleChange} />
                                            <InputField label="Heures Réelles Apprentis" name="costs.heuresReellesApprenti" type="number" step="0.5" value={formData.costs.heuresReellesApprenti} onChange={handleChange} />
                                        </div>
                                    </div>
                                </section>

                                <section className={`p-8 rounded-2xl shadow-sm border transition-all ${formData.costs.useKubota ? 'bg-orange-600 text-white' : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700'}`}>
                                    <h3 className={`text-lg font-black flex items-center gap-2 mb-6 uppercase tracking-tight ${formData.costs.useKubota ? 'text-white' : 'text-gray-900 dark:text-white'}`}>
                                        <Tractor className="w-5 h-5" /> Logistique Machine
                                    </h3>
                                    <label className={`flex items-center gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${formData.costs.useKubota ? 'bg-orange-700 border-white/30' : 'bg-gray-50 dark:bg-gray-900/30 border-gray-100 dark:border-gray-800 hover:border-orange-500'}`}>
                                        <input type="checkbox" name="costs.useKubota" checked={formData.costs.useKubota} onChange={handleChange} className="w-6 h-6 rounded-lg border-gray-300 text-orange-600 focus:ring-orange-500" />
                                        <div>
                                            <span className="font-black text-sm uppercase">USAGE DU KUBOTA</span>
                                            <p className={`text-[10px] font-bold uppercase opacity-60 ${formData.costs.useKubota ? 'text-orange-100' : 'text-gray-400'}`}>Indicateur de charge matérielle</p>
                                        </div>
                                    </label>
                                </section>

                                <section className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                                    <h3 className="text-lg font-black flex items-center gap-2 mb-6 uppercase tracking-tight">
                                        <Euro className="w-5 h-5 text-green-500" /> Frais Indirects
                                    </h3>
                                    <div className="space-y-4">
                                        <InputField label="Location Matériel (€)" name="costs.location" type="number" value={formData.costs.location} onChange={handleChange} />
                                        <InputField label="Transport / Décharges (€)" name="costs.transport" type="number" value={formData.costs.transport} onChange={handleChange} />
                                        <InputField label="Sous-traitance (€)" name="costs.sousTraitance" type="number" value={formData.costs.sousTraitance} onChange={handleChange} />
                                    </div>
                                </section>

                                <section className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
                                    <h3 className="text-lg font-black mb-4 flex items-center gap-2 uppercase tracking-tight">
                                        <FileText className="w-5 h-5 text-gray-400" /> Observations
                                    </h3>
                                    <TextAreaField label="Remarques Terrain" name="observations" value={formData.observations || ''} onChange={handleChange} placeholder="Détails sur l'accessibilité, les imprévus..." />
                                </section>
                            </div>
                        </form>
                    </div>
                </div>

                <footer className="flex justify-end items-center p-6 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 z-10 gap-4">
                    <button type="button" onClick={onClose} className="px-8 py-3 rounded-xl text-gray-500 font-black uppercase tracking-widest text-xs hover:bg-gray-100 transition-all">Fermer</button>
                    <button type="submit" form="project-form" className="px-12 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-black uppercase tracking-widest text-xs transition-all shadow-xl shadow-primary-500/30">
                        Sauvegarder les Données
                    </button>
                </footer>

                <div style={{ position: 'absolute', top: '-9999px', left: '-9999px' }}>
                    <div ref={printRef} className="w-[210mm] p-[15mm] bg-white text-gray-900 font-sans">
                        <div className="flex justify-between items-start border-b-[8px] border-primary-600 pb-8 mb-8">
                            <div>
                                <h1 className="text-4xl font-black uppercase tracking-tighter text-primary-700">EXPERTISE RENTABILITÉ</h1>
                                <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">Rapport généré le {new Date().toLocaleDateString()}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-2xl font-black text-gray-900">{formData.client.toUpperCase()}</p>
                                <p className="text-gray-500 font-bold text-sm uppercase">{formData.adresse}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-4 gap-6 mb-12">
                            {[
                                { label: 'CA Total HT', value: `${(formData.chiffreAffaires || 0).toLocaleString()} €` },
                                { label: 'Rentabilité', value: `${calculations.rentabilite}%` },
                                { label: 'Marge Nette', value: `${calculations.margeBrute.toLocaleString()} €` },
                                { label: 'Dérive Heures', value: hasBudgetHours ? `${calculations.varianceHeures}h` : 'N/A' }
                            ].map((s, i) => (
                                <div key={i} className="bg-gray-50 p-6 rounded-2xl border border-gray-200 text-center">
                                    <p className="text-[10px] font-black uppercase text-gray-400 mb-2">{s.label}</p>
                                    <p className="text-2xl font-black text-gray-800">{s.value}</p>
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-2 gap-10">
                            <section>
                                <h2 className="text-xs font-black uppercase border-b-2 border-gray-200 pb-2 mb-4 text-gray-400">Postes de Dépenses</h2>
                                <div className="space-y-3">
                                    <div className="flex justify-between text-sm"><span className="font-bold text-gray-500">Main d'œuvre</span><span className="font-black">{calculations.coutMainOeuvre.toLocaleString()} €</span></div>
                                    <div className="flex justify-between text-sm"><span className="font-bold text-gray-500">Fournitures</span><span className="font-black">{calculations.coutMateriaux.toLocaleString()} €</span></div>
                                    <div className="flex justify-between text-sm"><span className="font-bold text-gray-500">Frais logistiques</span><span className="font-black">{calculations.coutAutres.toLocaleString()} €</span></div>
                                    <div className="flex justify-between pt-3 border-t-2 border-primary-600 text-lg"><span className="font-black uppercase">Coût Total</span><span className="font-black text-primary-700">{calculations.coutTotal.toLocaleString()} €</span></div>
                                </div>
                            </section>

                            {calculations.recommendations.length > 0 && (
                                <section>
                                    <h2 className="text-xs font-black uppercase border-b-2 border-gray-200 pb-2 mb-4 text-gray-400">Ventilation de Vente Conseillée</h2>
                                    <div className="space-y-3">
                                        {calculations.recommendations.map((r, i) => (
                                            <div key={i} className="flex justify-between items-center p-3 bg-gray-50 rounded-xl">
                                                <span className="text-[10px] font-black uppercase text-gray-500">{r.task}</span>
                                                <span className="text-sm font-black text-primary-700">{Math.round(r.suggestedPrice).toLocaleString()} €</span>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}
                        </div>

                        {formData.observations && (
                            <div className="mt-12 p-6 border-2 border-gray-100 rounded-2xl italic text-gray-500 text-sm">
                                <p className="font-black uppercase text-[10px] mb-2 not-italic text-gray-400">Observations Terrain</p>
                                {formData.observations}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ProjectForm;