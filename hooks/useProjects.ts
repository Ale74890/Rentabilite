import { useState, useCallback, useMemo, useEffect } from 'react';
import { Chantier, ProjectType, ProjectStatus, Costs, Material, MaintenanceTaskType } from '../types';
import { useSettings, AppSettings } from '../contexts/SettingsContext';

const calculateProfitability = (chantier: Chantier, settings: AppSettings): Chantier => {
  const coutMainOeuvre =
    (chantier.costs.heuresReellesTechnicien * chantier.costs.tauxHoraireTechnicien) +
    (chantier.costs.heuresReellesApprenti * chantier.costs.tauxHoraireApprenti);

  const coutMateriaux = chantier.materials.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);

  const coutTotal =
    coutMainOeuvre +
    coutMateriaux +
    chantier.costs.location +
    chantier.costs.transport +
    chantier.costs.fraisGeneraux +
    chantier.costs.sousTraitance;

  const margeBrute = chantier.chiffreAffaires - coutTotal;
  const rentabilite = chantier.chiffreAffaires > 0 ? (margeBrute / chantier.chiffreAffaires) * 100 : 0;

  const totalHeuresReelles = chantier.costs.heuresReellesTechnicien + chantier.costs.heuresReellesApprenti;
  const varianceHeures = totalHeuresReelles - (chantier.costs.heuresPrevues || 0);

  // Calcul des recommandations de prix par tâche pour l'entretien
  let taskPricingRecommendations: { task: string, suggestedPrice: number }[] = [];
  if (chantier.type === ProjectType.Maintenance && chantier.maintenanceTasks && chantier.maintenanceTasks.length > 0) {
    const totalHoursTasks = chantier.maintenanceTasks.reduce((sum, t) => sum + t.heures, 0);
    const targetRevenue = coutTotal / (1 - (settings.objectifRentabilite / 100));

    taskPricingRecommendations = chantier.maintenanceTasks.map(t => ({
      task: t.type === MaintenanceTaskType.Libre ? (t.label || 'Tâche personnalisée') : t.type,
      suggestedPrice: totalHoursTasks > 0 ? (t.heures / totalHoursTasks) * targetRevenue : 0
    }));
  }

  return {
    ...chantier,
    coutMainOeuvre,
    coutMateriaux,
    coutTotal,
    margeBrute,
    rentabilite: parseFloat(rentabilite.toFixed(2)),
    varianceHeures,
    taskPricingRecommendations
  };
};

const initialProjects: Chantier[] = [
  {
    id: '1',
    client: 'M. Durand',
    adresse: '12 rue des Lilas, 75015 Paris',
    dateDebut: '2024-06-01',
    dateFin: '2024-06-15',
    type: ProjectType.Creation,
    techniciens: ['Paul', 'Pierre'],
    status: ProjectStatus.Completed,
    costs: {
      heuresPrevues: 60,
      heuresReellesTechnicien: 70,
      tauxHoraireTechnicien: 62,
      heuresReellesApprenti: 5,
      tauxHoraireApprenti: 35,
      location: 300,
      transport: 150,
      fraisGeneraux: 200,
      sousTraitance: 0,
      useKubota: false
    },
    materials: [
      { id: 'mat1', name: 'Terreau 50L', quantity: 20, unitPrice: 8.5 },
      { id: 'mat2', name: 'Paillage copeaux 70L', quantity: 15, unitPrice: 12 },
    ],
    margePrevionnelle: 30,
    chiffreAffaires: 12000,
  }
];

export const useProjects = () => {
  // Initialiser avec localStorage ou les données par défaut
  const [projects, setProjects] = useState<Chantier[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('projects');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.error("Erreur lecture localStorage", e);
        }
      }
    }
    return initialProjects;
  });

  // Sauvegarder dans localStorage à chaque modification
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('projects', JSON.stringify(projects));
    }
  }, [projects]);

  const { settings } = useSettings();

  const processedProjects = useMemo(() => {
    return projects.map(p => calculateProfitability(p, settings)).sort((a, b) => new Date(b.dateDebut).getTime() - new Date(a.dateDebut).getTime());
  }, [projects, settings]);

  const addProject = useCallback((newProjectData: Omit<Chantier, 'id' | 'status'>) => {
    const newProject: Chantier = {
      ...newProjectData,
      id: new Date().toISOString(),
      status: ProjectStatus.InProgress,
    };
    setProjects(prev => [...prev, newProject]);
  }, []);

  const updateProject = useCallback((updatedProject: Chantier) => {
    setProjects(prev => prev.map(p => p.id === updatedProject.id ? updatedProject : p));
  }, []);

  const getProject = useCallback((id: string) => {
    return processedProjects.find(p => p.id === id);
  }, [processedProjects]);

  return { projects: processedProjects, addProject, updateProject, getProject };
};