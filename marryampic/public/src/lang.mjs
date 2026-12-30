// SPDX-FileCopyrightText: 2008 Marc Le Douarain (French texts, from po/fr.po)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The original's two languages: the English strings of the source and the French catalogue.

const FRENCH = {
  "Players Nbr.": "Nbr. joueurs",
  "Player Name": "Nom joueur",
  "Cardset": "Theme",
  "Rule : Keep sound-pair listened": "Regle : Conserver paire-son jouee",
  "Rule : Current sound-pair listened": "Regle : Paire-son actuellement jouee",
  "Rule : Classic memory": "Regle : Memory classique",
  "Preview cards during %d %s": "Previsualiser cartes pendant %d %s",
  "sec": "sec",
  "secs": "secs",
  "Do not preview cards": "Ne pas previsualiser cartes",
  "Full Screen display": "Affichage plein ecran",
  "Window display": "Affichage fenetre",
  "Play !": "Jouer !",
  "Player": "Joueur",
  "The game engine is distributed under the terms of the GPL v2": "Le moteur de jeu est distribue sous les termes de la GPL v2",
  "See http://membres.lycos.fr/mavati/marryampic2 for cardsets": "Voir http://membres.lycos.fr/mavati/marryampic2 pour des themes",
  "Do not forget to send me your new cardset,": "N'oubliez pas de m'envoyer votre theme de jeu de cartes,",
  "if you make one !": "si vous en faites un !",
  "Well done": "Bravo",
  "find the pair": "trouvez la paire",
  "find a pair": "trouvez une paire",
  "Displaying the game...": "Affichage du jeu...",
  "Displaying the preview...": "Affichage de la previsualistion...",
  "Listen !": "Ecoutez !",
  "This is not the good sound-pair !!!": "Ce n'est pas la paire correspondant au son joue !!!",
  "This is not a pair...": "Ce n'est pas une paire...",
  "Click to see results...": "Cliquez pour voir les resultats...",
  "RESULTS": "RESULTATS",
  "Name": "Nom",
  "Found": "Trouves",
  "Attempts": "Essais",
};

export const translator = (language) => (language === "fr" ? (text) => FRENCH[text] ?? text : (text) => text);
