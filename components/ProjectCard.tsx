import React from 'react';
import { Chantier, ProjectStatus, ProjectType } from '../types';
import { OBJECTIF_RENTABILITE } from '../constants';
import { TrendingUp, TrendingDown, ArrowRight, CheckCircle, Clock, Sprout, Scissors, HardHat, PauseCircle, Tractor } from 'lucide-react';

interface ProjectCardProps {
  project: Chantier;
  onSelect: (project: Chantier) => void;
}

const ProjectTypeIcon: React.FC<{ type: ProjectType }> = ({ type }) => {
    switch (type) {
        case ProjectType.Creation:
            return <Sprout className="w-5 h-5 text-primary-700 dark:text-primary-400" />;
        case ProjectType.Maintenance:
            return <Scissors className="w-5 h-5 text-blue-500" />;
        case ProjectType.Divers:
            return <HardHat className="w-5 h-5 text-orange-500" />;
        default:
            return null;
    }
};

const ProjectCard: React.FC<ProjectCardProps> = ({ project, onSelect }) => {
  const rentabilite = project.rentabilite ?? 0;
  const isProfitable = rentabilite >= OBJECTIF_RENTABILITE;

  const getRentabilityColor = () => {
    if (rentabilite >= OBJECTIF_RENTABILITE) return 'text-green-500';
    if (rentabilite >= 10) return 'text-orange-500';
    return 'text-red-500';
  };

  const getRentabilityBarColor = () => {
    if (rentabilite >= OBJECTIF_RENTABILITE) return 'bg-green-500';
    if (rentabilite >= 10) return 'bg-orange-500';
    return 'bg-red-500';
  }

  const getBackgroundColor = () => {
    if (project.status === ProjectStatus.Completed) {
        if (rentabilite < 10) return 'bg-red-50 dark:bg-red-900/20 border-red-500/50';
        if (rentabilite < OBJECTIF_RENTABILITE) return 'bg-orange-50 dark:bg-orange-900/20 border-orange-500/50';
    }
    if (project.status === ProjectStatus.OnHold) return 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-500/50';
    return 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700';
  };

  const getStatusIcon = () => {
    switch(project.status) {
        case ProjectStatus.Completed:
            return <CheckCircle className="w-5 h-5 text-green-500" />;
        case ProjectStatus.OnHold:
            return <PauseCircle className="w-5 h-5 text-yellow-500" />;
        case ProjectStatus.InProgress:
            return <Clock className="w-5 h-5 text-blue-500" />;
        default:
            return <Clock className="w-5 h-5 text-gray-500" />;
    }
  }

  return (
    <div
      onClick={() => onSelect(project)}
      className={`p-6 rounded-xl shadow-lg border ${getBackgroundColor()} hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between space-y-4 relative overflow-hidden`}
    >
      {project.costs.useKubota && (
          <div className="absolute top-0 right-0 bg-orange-500 text-white px-3 py-1 rounded-bl-xl flex items-center gap-1 shadow-md">
              <Tractor className="w-3.5 h-3.5" />
              <span className="text-[10px] font-black uppercase">Kubota</span>
          </div>
      )}
      
      <div>
        <div className="flex justify-between items-start">
          <div className="flex items-center space-x-3">
              <ProjectTypeIcon type={project.type} />
              <h3 className="text-lg font-bold text-gray-900 dark:text-white truncate">{project.client}</h3>
          </div>
          <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400 flex-shrink-0">
            {getStatusIcon()}
            <span className="font-bold">{project.status}</span>
          </div>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 uppercase font-black text-[10px] tracking-widest">{project.type}</p>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between items-baseline">
          <span className="text-sm text-gray-600 dark:text-gray-300 font-bold">Rentabilité</span>
          <div className={`flex items-center font-black text-2xl ${getRentabilityColor()}`}>
            {isProfitable ? <TrendingUp className="w-6 h-6 mr-1" /> : <TrendingDown className="w-6 h-6 mr-1" />}
            <span>{rentabilite}%</span>
          </div>
        </div>
        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
          <div
            className={`h-2.5 rounded-full transition-all duration-1000 ${getRentabilityBarColor()}`}
            style={{ width: `${Math.min(Math.abs(rentabilite), 100)}%` }}
          ></div>
        </div>
      </div>

      <div className="flex justify-between items-center text-sm pt-2 border-t border-gray-100 dark:border-gray-700/50">
        <div className="text-gray-500 dark:text-gray-400">
          <span className="font-black uppercase text-[10px] mr-1">Marge:</span> 
          <span className="font-bold text-gray-900 dark:text-white">
            {project.margeBrute?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) ?? '0,00 €'}
          </span>
        </div>
        <div className="flex items-center font-black text-primary-600 dark:text-primary-400 text-xs uppercase tracking-widest">
          <span>Détails</span>
          <ArrowRight className="w-4 h-4 ml-1" />
        </div>
      </div>
    </div>
  );
};

export default ProjectCard;