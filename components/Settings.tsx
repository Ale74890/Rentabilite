import React, { useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { Save, RotateCcw, X, DollarSign, Percent, Truck, Tractor, Key, ShieldCheck } from 'lucide-react';

interface SettingsProps {
    isOpen: boolean;
    onClose: () => void;
}

const Settings: React.FC<SettingsProps> = ({ isOpen, onClose }) => {
    const { settings, updateSettings, resetSettings } = useSettings();
    const [localSettings, setLocalSettings] = useState(settings);

    // Synchroniser l'état local quand le modal s'ouvre
    React.useEffect(() => {
        if (isOpen) {
            setLocalSettings(settings);
        }
    }, [isOpen, settings]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value, type } = e.target;
        const val = type === 'number' ? parseFloat(value) : value;
        setLocalSettings(prev => ({ ...prev, [name]: val }));
    };

    const handleSave = () => {
        updateSettings(localSettings);
        onClose();
    };

    const handleReset = () => {
        if (confirm("Voulez-vous vraiment remettre les paramètres par défaut ?")) {
            resetSettings();
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-center items-center p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden transform transition-all scale-100">
                <header className="flex justify-between items-center p-6 border-b border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800">
                    <h2 className="text-xl font-black text-gray-900 dark:text-white flex items-center gap-2">
                        <DollarSign className="w-6 h-6 text-primary-600" />
                        Paramètres Généraux
                    </h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors">
                        <X className="w-6 h-6" />
                    </button>
                </header>

                <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">

                    <section className="space-y-4">
                        <h3 className="text-sm font-black uppercase text-gray-400 tracking-wider mb-2">Coûts de Main d'Oeuvre</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">Technicien (€/h)</label>
                                <input
                                    type="number"
                                    name="tauxHoraireTechnicien"
                                    value={localSettings.tauxHoraireTechnicien}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-900 border-none focus:ring-2 focus:ring-primary-500 font-bold"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">Apprenti (€/h)</label>
                                <input
                                    type="number"
                                    name="tauxHoraireApprenti"
                                    value={localSettings.tauxHoraireApprenti}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-900 border-none focus:ring-2 focus:ring-primary-500 font-bold"
                                />
                            </div>
                        </div>
                    </section>

                    <section className="space-y-4">
                        <h3 className="text-sm font-black uppercase text-gray-400 tracking-wider mb-2">Objectifs & Logistique</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1"><Percent className="w-3 h-3" /> Marge Cible (%)</label>
                                <input
                                    type="number"
                                    name="objectifRentabilite"
                                    value={localSettings.objectifRentabilite}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-900 border-none focus:ring-2 focus:ring-primary-500 font-bold"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1"><Truck className="w-3 h-3" /> Trajet (€/u)</label>
                                <input
                                    type="number"
                                    name="coutTransportUnitaire"
                                    value={localSettings.coutTransportUnitaire}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-900 border-none focus:ring-2 focus:ring-primary-500 font-bold"
                                />
                            </div>
                            <div className="col-span-2">
                                <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1"><Tractor className="w-3 h-3" /> Forfait Kubota (€/h)</label>
                                <input
                                    type="number"
                                    name="coutHoraireKubota"
                                    value={localSettings.coutHoraireKubota}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-900 border-none focus:ring-2 focus:ring-primary-500 font-bold"
                                />
                            </div>
                        </div>
                    </section>

                    <section className="space-y-4 p-4 bg-primary-50 dark:bg-primary-900/10 rounded-xl border border-primary-100 dark:border-primary-900/30">
                        <h3 className="text-sm font-black uppercase text-primary-600 dark:text-primary-400 tracking-wider mb-2 flex items-center gap-2">
                            <Key className="w-4 h-4" /> Configuration IA
                        </h3>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">Clé API Gemini</label>
                            <div className="relative">
                                <input
                                    type="password"
                                    name="geminiApiKey"
                                    value={localSettings.geminiApiKey}
                                    onChange={handleChange}
                                    placeholder="Collez votre clé API ici..."
                                    className="w-full pl-4 pr-10 py-2 rounded-xl bg-white dark:bg-gray-900 border-none focus:ring-2 focus:ring-primary-500 font-mono text-sm shadow-sm"
                                />
                                <ShieldCheck className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 ${localSettings.geminiApiKey ? 'text-green-500' : 'text-gray-300'}`} />
                            </div>
                            <p className="text-xs text-gray-500 mt-2">La clé est stockée uniquement sur votre appareil.</p>
                        </div>
                    </section>

                </div>

                <footer className="flex justify-between items-center p-6 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                    <button onClick={handleReset} className="flex items-center gap-2 px-4 py-2 rounded-lg text-gray-500 hover:text-red-500 hover:bg-red-50 transition-colors font-bold text-sm">
                        <RotateCcw className="w-4 h-4" /> Rétablir défauts
                    </button>
                    <div className="flex gap-3">
                        <button onClick={onClose} className="px-6 py-2 rounded-xl text-gray-600 font-bold hover:bg-gray-200 transition-colors">
                            Annuler
                        </button>
                        <button onClick={handleSave} className="flex items-center gap-2 px-6 py-2 rounded-xl bg-primary-600 text-white font-bold hover:bg-primary-700 transition-colors shadow-lg shadow-primary-500/20 active:scale-95">
                            <Save className="w-4 h-4" /> Enregistrer
                        </button>
                    </div>
                </footer>
            </div>
        </div>
    );
};

export default Settings;
