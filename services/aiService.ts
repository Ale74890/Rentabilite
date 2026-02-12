import { GoogleGenerativeAI } from "@google/generative-ai";
import { Chantier } from "../types";

export const analyzeProject = async (apiKey: string, project: Chantier): Promise<string> => {
    if (!apiKey) {
        throw new Error("Clé API Gemini manquante. Veuillez la configurer dans les paramètres.");
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `
    En tant qu'expert en rentabilité de chantiers paysagers, analyse ce projet :
    
    Client: ${project.client}
    Type: ${project.type}
    Marge Prévisionnelle: ${project.margePrevionnelle}%
    Chiffre d'Affaires: ${project.chiffreAffaires}€
    Coût Total: ${project.costs.heuresReellesTechnicien * project.costs.tauxHoraireTechnicien + project.costs.heuresReellesApprenti * project.costs.tauxHoraireApprenti + project.costs.transport + project.costs.location + project.costs.fraisGeneraux + project.costs.sousTraitance}€
    Heures Prévues: ${project.costs.heuresPrevues}
    Heures Réelles: ${project.costs.heuresReellesTechnicien + project.costs.heuresReellesApprenti}
    
    Donne-moi 3 recommandations concrètes pour améliorer la rentabilité de ce chantier ou des futurs chantiers similaires.
    Sois direct, professionnel et concis. Réponds en français.
  `;

    try {
        const result = await model.generateContent(prompt);
        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error("Erreur Gemini:", error);
        throw new Error("Impossible d'analyser le projet. Vérifiez votre clé API et votre connexion.");
    }
};
