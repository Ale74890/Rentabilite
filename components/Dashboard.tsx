import React, { useState, useMemo, useContext, useCallback } from 'react';
import { useProjects } from '../hooks/useProjects';
import { useSettings } from '../contexts/SettingsContext';
import { ThemeContext } from '../contexts/ThemeContext';
import { Chantier, ProjectStatus, ProjectType } from '../types';
import ProjectCard from './ProjectCard';
import ProjectRow from './ProjectRow';
import ProjectForm from './ProjectForm';
import Settings from './Settings';
import {
  Settings as SettingsIcon,
  LayoutDashboard,
  BarChart3,
  Moon,
  Sun,
  PlusCircle,
  Leaf,
  Wallet,
  TrendingUp,
  PieChart,
  Calendar,
  Users,
  Medal,
  Clock,
  ArrowUpRight,
  Search,
  X,
  Sprout,
  Scissors,
  HardHat
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Bar,
  Line,
  ReferenceLine
} from 'recharts';

type ViewMode = 'dashboard' | 'analytics';

const Dashboard: React.FC = () => {
  const { projects, addProject, updateProject } = useProjects();
  const { settings } = useSettings();
  const [selectedProject, setSelectedProject] = useState<Chantier | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<ProjectType | 'all'>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('dashboard');
  const { theme, toggleTheme } = useContext(ThemeContext);

  const OBJECTIF_RENTABILITE = settings.objectifRentabilite;

  const handleCreateNew = () => {
    setSelectedProject(null);
    setIsCreating(true);
  };

  const handleSelectProject = (project: Chantier) => {
    setSelectedProject(project);
    setIsCreating(false);
  };

  const handleCloseModal = () => {
    setSelectedProject(null);
    setIsCreating(false);
  };

  const filteredProjects = useMemo(() => {
    const OBJECTIF_RENTABILITE = settings.objectifRentabilite; // Declared here for consistency if needed elsewhere in this memo
    return projects.filter(p => {
      const matchesSearch = p.client.toLowerCase().includes(searchTerm.toLowerCase()) || p.adresse.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFilter = typeFilter === 'all' || p.type === typeFilter;
      return matchesSearch && matchesFilter;
    });
  }, [projects, searchTerm, typeFilter, settings]); // added settings dependency

  const analyticsData = useMemo(() => {
    const OBJECTIF_RENTABILITE = settings.objectifRentabilite; // Use settings here too

    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    const currentYear = new Date().getFullYear();
    const completedProjects = projects.filter(p => p.status === ProjectStatus.Completed);

    const monthlyData = months.map((month, index) => {
      const projectsInMonth = completedProjects.filter(p => {
        const date = new Date(p.dateFin || p.dateDebut);
        return date.getMonth() === index && date.getFullYear() === currentYear;
      });

      const totalCA = projectsInMonth.reduce((sum, p) => sum + (p.chiffreAffaires || 0), 0);
      const avgRentability = projectsInMonth.length > 0
        ? projectsInMonth.reduce((sum, p) => sum + (p.rentabilite || 0), 0) / projectsInMonth.length
        : 0;

      return {
        name: month,
        'CA HT (€)': totalCA,
        'Rentabilité (%)': parseFloat(avgRentability.toFixed(1)),
      };
    });

    const techStatsMap: Record<string, {
      name: string,
      projectsCount: number,
      totalMargin: number,
      totalHours: number,
      avgRentability: number,
      successCount: number
    }> = {};

    completedProjects.forEach(p => {
      const techCount = p.techniciens.length;
      if (techCount === 0) return;

      const marginPerTech = (p.margeBrute || 0) / techCount;
      const hoursPerTech = (p.costs.heuresReellesTechnicien || 0) / techCount;
      const isSuccessful = (p.rentabilite || 0) >= OBJECTIF_RENTABILITE;

      p.techniciens.forEach(techName => {
        if (!techStatsMap[techName]) {
          techStatsMap[techName] = { name: techName, projectsCount: 0, totalMargin: 0, totalHours: 0, avgRentability: 0, successCount: 0 };
        }
        const stats = techStatsMap[techName];
        stats.projectsCount += 1;
        stats.totalMargin += marginPerTech;
        stats.totalHours += hoursPerTech;
        stats.avgRentability += (p.rentabilite || 0);
        if (isSuccessful) stats.successCount += 1;
      });
    });

    const technicianPerformance = Object.values(techStatsMap).map(stats => ({
      ...stats,
      avgRentability: stats.projectsCount > 0 ? parseFloat((stats.avgRentability / stats.projectsCount).toFixed(1)) : 0,
      successRate: stats.projectsCount > 0 ? parseFloat(((stats.successCount / stats.projectsCount) * 100).toFixed(0)) : 0,
      efficiency: stats.totalHours > 0 ? parseFloat((stats.totalMargin / stats.totalHours).toFixed(2)) : 0
    })).sort((a, b) => b.totalMargin - a.totalMargin);

    const completedThisYear = completedProjects.filter(p => new Date(p.dateFin || p.dateDebut).getFullYear() === currentYear);
    const totalCAYear = completedThisYear.reduce((sum, p) => sum + (p.chiffreAffaires || 0), 0);
    const avgMargeYear = completedThisYear.length > 0
      ? completedThisYear.reduce((sum, p) => sum + (p.rentabilite || 0), 0) / completedThisYear.length
      : 0;
    const projectsAboveGoal = completedThisYear.filter(p => (p.rentabilite || 0) >= OBJECTIF_RENTABILITE).length;

    return { monthlyData, totalCAYear, avgMargeYear, projectsAboveGoal, totalProjects: completedThisYear.length, technicianPerformance };
  }, [projects, settings]);

  const activeProjects = filteredProjects.filter(p => p.status === ProjectStatus.InProgress);
  const onHoldProjects = filteredProjects.filter(p => p.status === ProjectStatus.OnHold);
  const completedProjects = filteredProjects.filter(p => p.status === ProjectStatus.Completed);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      // Need to access settings here if I want to show goal line dynamically in tooltip, but it's optional.
      // However, the main return uses OBJECTIF_RENTABILITE in ReferenceLine.
      // I need to make sure I am extracting it from settings at the top level of the component, which I did in previous step.
      return (
        <div className="bg-white dark:bg-gray-800 p-3 border border-gray-200 dark:border-gray-600 rounded-lg shadow-xl">
          <p className="font-bold text-gray-800 dark:text-gray-100 mb-2 border-b pb-1">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm font-medium" style={{ color: entry.color }}>
              {entry.name}: {entry.value.toLocaleString()} {entry.name.includes('%') ? '%' : '€'}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const FilterButton: React.FC<{ type: ProjectType | 'all', label: string, icon?: React.ReactNode }> = ({ type, label, icon }) => {
    const isActive = typeFilter === type;
    return (
      <button
        onClick={() => setTypeFilter(type)}
        className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full transition-all ${isActive
          ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/30 scale-105'
          : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600'
          }`}
      >
        {icon}
        {label}
      </button>
    );
  };

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
        <div className="flex items-center space-x-3 group cursor-default">
          <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-xl">
            <Leaf className="w-8 h-8 text-primary-500" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900 dark:text-white leading-tight">
              Paysage Rentabilité Pro
            </h1>
            <p className="text-sm text-gray-500 font-medium">Pilotage financier de précision</p>
          </div>
        </div>

        <div className="flex items-center space-x-3 bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setViewMode('dashboard')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'dashboard' ? 'bg-primary-600 text-white' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
          >
            <LayoutDashboard className="w-4 h-4" />
            Tableau
          </button>
          <button
            onClick={() => setViewMode('analytics')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'analytics' ? 'bg-primary-600 text-white' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
          >
            <BarChart3 className="w-4 h-4" />
            Analyses
          </button>
        </div>

        <div className="flex items-center space-x-4">
          <button onClick={toggleTheme} className="p-2.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all shadow-sm">
            {theme === 'light' ? <Moon className="w-5 h-5 text-gray-600" /> : <Sun className="w-5 h-5 text-yellow-400" />}
          </button>
          <button onClick={() => setIsSettingsOpen(true)} className="p-2.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all shadow-sm group">
            <SettingsIcon className="w-5 h-5 text-gray-600 dark:text-gray-400 group-hover:rotate-90 transition-transform" />
          </button>
          <button
            onClick={handleCreateNew}
            className="flex items-center space-x-2 bg-primary-600 hover:bg-primary-700 text-white font-bold py-2.5 px-6 rounded-xl transition-all transform hover:scale-105 shadow-lg shadow-primary-500/25 active:scale-95"
          >
            <PlusCircle className="w-5 h-5" />
            <span>Nouveau Chantier</span>
          </button>
        </div>
      </header>

      {viewMode === 'analytics' ? (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                  <Wallet className="w-5 h-5 text-blue-600" />
                </div>
                <span className="text-xs font-bold text-gray-400 uppercase">Année en cours</span>
              </div>
              <p className="text-sm font-medium text-gray-500">CA Global Réalisé</p>
              <p className="text-2xl font-black text-gray-900 dark:text-white">{analyticsData.totalCAYear.toLocaleString('fr-FR')} €</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-green-600" />
                </div>
                <span className="text-xs font-bold text-gray-400 uppercase">Performance</span>
              </div>
              <p className="text-sm font-medium text-gray-500">Rentabilité Moyenne</p>
              <p className="text-2xl font-black text-gray-900 dark:text-white">{analyticsData.avgMargeYear.toFixed(1)} %</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                  <PieChart className="w-5 h-5 text-purple-600" />
                </div>
                <span className="text-xs font-bold text-gray-400 uppercase">Succès</span>
              </div>
              <p className="text-sm font-medium text-gray-500">Objectif Atteint</p>
              <p className="text-2xl font-black text-gray-900 dark:text-white">{analyticsData.projectsAboveGoal} / {analyticsData.totalProjects}</p>
            </div>
            <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700">
              <div className="flex justify-between items-start mb-2">
                <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-lg">
                  <Calendar className="w-5 h-5 text-orange-600" />
                </div>
                <span className="text-xs font-bold text-gray-400 uppercase">Volume</span>
              </div>
              <p className="text-sm font-medium text-gray-500">Chantiers Terminés</p>
              <p className="text-2xl font-black text-gray-900 dark:text-white">{analyticsData.totalProjects}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">Évolution de la Rentabilité & CA</h2>
                  <p className="text-sm text-gray-500">Moyenne mensuelle pour l'année {new Date().getFullYear()}</p>
                </div>
                <div className="flex items-center gap-4 text-xs font-bold text-gray-400 uppercase">
                  <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-primary-600 rounded-sm"></div> CA HT</div>
                  <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-orange-500 rounded-sm"></div> Rentabilité</div>
                </div>
              </div>
              <div style={{ width: '100%', height: 350 }}>
                <ResponsiveContainer>
                  <ComposedChart data={analyticsData.monthlyData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#374151' : '#f3f4f6'} />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: theme === 'dark' ? '#9ca3af' : '#6b7280', fontSize: 12, fontWeight: 600 }}
                      dy={10}
                    />
                    <YAxis
                      yAxisId="left"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: theme === 'dark' ? '#9ca3af' : '#6b7280', fontSize: 12 }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      unit="%"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#f97316', fontSize: 12 }}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: theme === 'dark' ? '#374151' : '#f9fafb', radius: 4 }} />
                    <Bar
                      yAxisId="left"
                      name="CA HT (€)"
                      dataKey="CA HT (€)"
                      fill="#16a34a"
                      radius={[6, 6, 0, 0]}
                      barSize={40}
                    />
                    <Line
                      yAxisId="right"
                      name="Rentabilité (%)"
                      type="monotone"
                      dataKey="Rentabilité (%)"
                      stroke="#f97316"
                      strokeWidth={4}
                      dot={{ r: 6, fill: '#f97316', strokeWidth: 2, stroke: '#fff' }}
                      activeDot={{ r: 8, strokeWidth: 0 }}
                    />
                    <ReferenceLine yAxisId="right" y={settings.objectifRentabilite} stroke="#f97316" strokeDasharray="5 5" opacity={0.5} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg">
                  <Users className="w-5 h-5 text-primary-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Performance Équipe</h2>
              </div>
              <div className="space-y-4">
                {analyticsData.technicianPerformance.length > 0 ? analyticsData.technicianPerformance.map((tech, idx) => (
                  <div key={tech.name} className="group p-4 bg-gray-50 dark:bg-gray-900/30 rounded-xl border border-gray-100 dark:border-gray-700 hover:border-primary-500 transition-colors">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-full ${idx === 0 ? 'bg-yellow-100 text-yellow-600' : 'bg-gray-200 text-gray-500'}`}>
                          <Medal className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-gray-900 dark:text-white">{tech.name}</span>
                      </div>
                      <div className={`px-2 py-0.5 rounded-md text-xs font-black ${tech.avgRentability >= OBJECTIF_RENTABILITE ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                        {tech.avgRentability}%
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex flex-col">
                        <span className="text-[10px] uppercase font-black text-gray-400">Marge Générée</span>
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-200">{Math.round(tech.totalMargin).toLocaleString()} €</span>
                      </div>
                      <div className="flex flex-col text-right">
                        <span className="text-[10px] uppercase font-black text-gray-400">Taux réussite</span>
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-200">{tech.successRate}%</span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between pt-3 border-t border-gray-200/50 dark:border-gray-700/50">
                      <div className="flex items-center gap-1.5 text-xs text-gray-500 font-medium">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{Math.round(tech.totalHours)}h effectuées</span>
                      </div>
                      <div className="flex items-center gap-1 text-xs font-bold text-primary-600">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        {tech.efficiency}€ /h
                      </div>
                    </div>
                  </div>
                )) : (
                  <div className="py-12 text-center text-gray-400 font-medium italic">Terminez des chantiers pour voir les analyses</div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-4 bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700">
            <div className="relative w-full md:w-auto md:flex-grow max-w-2xl">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher un client, une adresse..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-10 py-3.5 bg-gray-50 dark:bg-gray-700/50 border-none rounded-xl focus:ring-2 focus:ring-primary-500 outline-none text-sm transition-all shadow-inner"
              />
              {searchTerm && <X onClick={() => setSearchTerm('')} className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 hover:text-primary-500 cursor-pointer transition-colors" />}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              <FilterButton type="all" label="Tous" />
              <FilterButton type={ProjectType.Creation} label="Création" icon={<Sprout className="w-4 h-4" />} />
              <FilterButton type={ProjectType.Maintenance} label="Entretien" icon={<Scissors className="w-4 h-4" />} />
              <FilterButton type={ProjectType.Divers} label="Divers" icon={<HardHat className="w-4 h-4" />} />
            </div>
          </div>

          <div className="space-y-12">
            <section>
              <div className="flex items-center gap-3 mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Chantiers en cours</h2>
                <span className="bg-primary-100 text-primary-700 text-xs font-black px-2.5 py-1 rounded-lg dark:bg-primary-900/40 dark:text-primary-400">{activeProjects.length}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {activeProjects.length > 0 ? activeProjects.map(p => (
                  <ProjectCard key={p.id} project={p} onSelect={handleSelectProject} />
                )) : <div className="col-span-full py-12 text-center bg-gray-50 dark:bg-gray-800/50 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 font-medium">Aucun chantier actif</div>}
              </div>
            </section>

            {onHoldProjects.length > 0 && (
              <section>
                <div className="flex items-center gap-3 mb-6">
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">En attente</h2>
                  <span className="bg-yellow-100 text-yellow-700 text-xs font-black px-2.5 py-1 rounded-lg dark:bg-yellow-900/40 dark:text-yellow-400">{onHoldProjects.length}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {onHoldProjects.map(p => (
                    <ProjectCard key={p.id} project={p} onSelect={handleSelectProject} />
                  ))}
                </div>
              </section>
            )}

            <section>
              <div className="flex items-center gap-3 mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Historique des Terminés</h2>
                <span className="bg-gray-100 text-gray-700 text-xs font-black px-2.5 py-1 rounded-lg dark:bg-gray-700 dark:text-gray-300">{completedProjects.length}</span>
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
                {completedProjects.length > 0 ? (
                  <div className="flex flex-col">
                    <div className="hidden md:grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50/50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                      <div className="col-span-3 text-[10px] font-black text-gray-400 uppercase tracking-widest">Client / Lieu</div>
                      <div className="col-span-2 text-[10px] font-black text-gray-400 uppercase tracking-widest">Équipe / Date</div>
                      <div className="col-span-2 text-[10px] font-black text-gray-400 uppercase tracking-widest">CA HT</div>
                      <div className="col-span-2 text-[10px] font-black text-gray-400 uppercase tracking-widest">Coût Réel</div>
                      <div className="col-span-1.5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Marge €</div>
                      <div className="col-span-1.5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right pr-4">Rentabilité</div>
                    </div>
                    {completedProjects.map(p => (
                      <ProjectRow key={p.id} project={p} onSelect={handleSelectProject} />
                    ))}
                  </div>
                ) : (
                  <div className="py-12 text-center text-gray-400 font-medium italic">Aucun chantier terminé</div>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {(isCreating || selectedProject) && (
        <ProjectForm
          project={selectedProject}
          isOpen={isCreating || !!selectedProject}
          onClose={handleCloseModal}
          onSave={selectedProject ? updateProject : addProject}
        />
      )}

      <Settings isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

    </div>
  );
};

export default Dashboard;