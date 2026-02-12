import React from 'react';
import { Chantier, ProjectStatus, ProjectType } from '../types';
import { OBJECTIF_RENTABILITE } from '../constants';
import { TrendingUp, TrendingDown, ChevronRight, Sprout, Scissors, HardHat, Calendar, Euro, Users, Receipt, Target } from 'lucide-react';

interface ProjectRowProps {
  project: Chantier;
  onSelect: (project: Chantier) => void;
}

const ProjectTypeIcon: React.FC<{ type: ProjectType }> = ({ type }) => {
    switch (type) {
        case ProjectType.Creation:
            return <Sprout className="w-3.5 h-3.5 text-primary-600" />;
        case ProjectType.Maintenance:
            return <Scissors className="w-3.5 h-3.5 text-blue-500" />;
        case ProjectType.Divers:
            return <HardHat className="w-3.5 h-3.5 text-orange-500" />;
        default:
            return null;
    }
};

const ProjectRow: React.FC<ProjectRowProps> = ({ project, onSelect }) => {
  const rentabilite = project.rentabilite ?? 0;
  const isProfitable = rentabilite >= OBJECTIF_RENTABILITE;
  const margin = project.margeBrute ?? 0;
  const totalCost = project.coutTotal ?? 0;

  const getRentabilityBadgeColor = () => {
    if (rentabilite >= OBJECTIF_RENTABILITE) return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
    if (rentabilite >= 10) return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400';
    return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
  };

  return (
    <div
      onClick={() => onSelect(project)}
      className="group grid grid-cols-1 md:grid-cols-12 gap-3 items-center py-2 px-4 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 border-b border-gray-100 dark:border-gray-700 transition-all cursor-pointer overflow-hidden"
    >
      <div className="md:col-span-3 flex items-center space-x-2.5">
        <div className="flex-shrink-0 p-1.5 bg-gray-100 dark:bg-gray-700 rounded-md">
            <ProjectTypeIcon type={project.type} />
        </div>
        <div className="truncate">
            <h3 className="font-bold text-gray-900 dark:text-white truncate text-xs leading-none mb-1">{project.client}</h3>
            <p className="text-[10px] text-gray-400 truncate uppercase font-semibold tracking-tight leading-none">{project.adresse}</p>
        </div>
      </div>

      <div className="md:col-span-2 flex flex-col space-y-0.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-600 dark:text-gray-400">
            <Calendar className="w-2.5 h-2.5 text-primary-500" />
            <span>{project.dateFin || project.dateDebut}</span>
        </div>
        <div className="flex items-center gap-1.5 overflow-hidden">
            <Users className="w-2.5 h-2.5 text-blue-400" />
            <span className="text-[9px] font-medium text-gray-500 truncate">
                {project.techniciens.length > 0 ? project.techniciens.join(', ') : 'Aucun technicien'}
            </span>
        </div>
      </div>

      <div className="md:col-span-2 flex flex-col">
        <span className="text-[8px] font-black uppercase text-gray-400 tracking-wider mb-0.5">CA HT</span>
        <div className="flex items-center gap-1 text-xs font-bold text-gray-900 dark:text-white">
            {project.chiffreAffaires.toLocaleString('fr-FR')} €
        </div>
      </div>

      <div className="md:col-span-2 flex flex-col">
        <span className="text-[8px] font-black uppercase text-gray-400 tracking-wider mb-0.5">Coût Réel</span>
        <div className="flex items-center gap-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
            {totalCost.toLocaleString('fr-FR')} €
        </div>
      </div>

      <div className="md:col-span-1.5 flex flex-col">
        <span className="text-[8px] font-black uppercase text-gray-400 tracking-wider mb-0.5">Marge</span>
        <div className={`text-xs font-bold ${margin >= 0 ? 'text-gray-700 dark:text-gray-200' : 'text-red-500'}`}>
            {margin.toLocaleString('fr-FR')} €
        </div>
      </div>

      <div className="md:col-span-1.5 flex justify-end items-center space-x-2">
        <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black shadow-sm ${getRentabilityBadgeColor()}`}>
            {isProfitable ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
            {rentabilite}%
        </div>
        <div className="p-1 rounded-full bg-gray-50 dark:bg-gray-700 text-gray-300 group-hover:bg-primary-600 group-hover:text-white transition-all">
            <ChevronRight className="w-3.5 h-3.5" />
        </div>
      </div>
    </div>
  );
};

export default ProjectRow;