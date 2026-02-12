export enum ProjectType {
  Creation = "Création",
  Maintenance = "Entretien",
  Divers = "Divers",
}

export enum MaintenanceTaskType {
  Tonte = "Tonte",
  Taille = "Taille",
  Elagage = "Élagage",
  Desherbage = "Désherbage",
  Nettoyage = "Nettoyage",
  Traitement = "Traitement",
  Libre = "Libre",
}

export interface MaintenancePrestation {
  type: MaintenanceTaskType;
  heures: number;
  label?: string; // Nom personnalisé si type === Libre
}

export enum ProjectStatus {
  InProgress = "En cours",
  OnHold = "En attente",
  Completed = "Terminé",
  Archived = "Archivé",
}

export interface Material {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface Costs {
  heuresPrevues: number;
  heuresReellesTechnicien: number;
  tauxHoraireTechnicien: number;
  heuresReellesApprenti: number;
  tauxHoraireApprenti: number;
  location: number;
  transport: number;
  nombreTransports?: number;
  fraisGeneraux: number;
  sousTraitance: number;
  useKubota: boolean;
}

export interface Document {
    name: string;
}

export interface Chantier {
  id:string;
  client: string;
  adresse: string;
  dateDebut: string;
  dateFin: string;
  type: ProjectType;
  maintenanceTasks?: MaintenancePrestation[];
  techniciens: string[];
  status: ProjectStatus;
  
  costs: Costs;
  materials: Material[];
  documents?: Document[];
  
  margePrevionnelle: number; // en %
  chiffreAffaires: number;

  observations?: string;

  // Champs calculés
  coutMainOeuvre?: number;
  coutMateriaux?: number;
  coutTotal?: number;
  margeBrute?: number;
  rentabilite?: number; // en %
  varianceHeures?: number; // Différence entre prévu et réel
  
  // Recommandations par tâche
  taskPricingRecommendations?: {task: string, suggestedPrice: number}[];
}