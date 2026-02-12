import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { COUT_HORAIRE_TECHNICIEN_DEFAUT, COUT_HORAIRE_APPRENTI_DEFAUT, OBJECTIF_RENTABILITE, COUT_TRANSPORT_UNITAIRE, COUT_HORAIRE_KUBOTA } from '../constants';

export interface AppSettings {
    tauxHoraireTechnicien: number;
    tauxHoraireApprenti: number;
    objectifRentabilite: number;
    coutTransportUnitaire: number;
    coutHoraireKubota: number;
    geminiApiKey: string;
}

const defaultSettings: AppSettings = {
    tauxHoraireTechnicien: COUT_HORAIRE_TECHNICIEN_DEFAUT,
    tauxHoraireApprenti: COUT_HORAIRE_APPRENTI_DEFAUT,
    objectifRentabilite: OBJECTIF_RENTABILITE,
    coutTransportUnitaire: COUT_TRANSPORT_UNITAIRE,
    coutHoraireKubota: COUT_HORAIRE_KUBOTA || 45,
    geminiApiKey: '',
};

interface SettingsContextType {
    settings: AppSettings;
    updateSettings: (newSettings: Partial<AppSettings>) => void;
    resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [settings, setSettings] = useState<AppSettings>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('app_settings');
            if (saved) {
                try {
                    return { ...defaultSettings, ...JSON.parse(saved) };
                } catch (e) {
                    console.error("Erreur lecture settings localStorage", e);
                }
            }
        }
        return defaultSettings;
    });

    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('app_settings', JSON.stringify(settings));
        }
    }, [settings]);

    const updateSettings = (newSettings: Partial<AppSettings>) => {
        setSettings(prev => ({ ...prev, ...newSettings }));
    };

    const resetSettings = () => {
        setSettings(defaultSettings);
    };

    return (
        <SettingsContext.Provider value={{ settings, updateSettings, resetSettings }}>
            {children}
        </SettingsContext.Provider>
    );
};

export const useSettings = () => {
    const context = useContext(SettingsContext);
    if (context === undefined) {
        throw new Error('useSettings must be used within a SettingsProvider');
    }
    return context;
};
