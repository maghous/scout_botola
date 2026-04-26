# 🏆 Botola Scout — Plateforme d'Analyse Joueurs

![Version](https://img.shields.io/badge/Version-1.0.0-blue.svg)
![Botola Pro](https://img.shields.io/badge/Ligue-Botola_Pro-green.svg)
![Data](https://img.shields.io/badge/Data-54_Metrics-orange.svg)

**Botola Scout** est une plateforme analytique avancée conçue pour les scouts, analystes et entraîneurs du football marocain. Elle permet d'analyser en profondeur les performances de plus de 300 joueurs de la Botola Pro à travers 54 métriques normalisées par 90 minutes.

---

## 🚀 Fonctionnalités Clés

- **🔍 Base de Données Joueurs** : Explorez l'intégralité des joueurs avec des filtres avancés (poste, club, âge, métriques).
- **⚖️ Comparateur Face-à-Face** : Comparez directement deux joueurs sur l'ensemble de leurs indicateurs de performance.
- **🕸️ Radar de Performance** : Visualisez le profil complet d'un joueur via des diagrammes en radar (Offensif, Défensif, Relance, Physique).
- **📈 Évolution de Carrière** : Suivez la trajectoire d'un joueur depuis la saison 2017-2018.
- **📄 Rapport Tactique Automatisé** : Générez des fiches de scouting professionnelles basées sur l'algorithme de "Fit" tactique.
- **🛡️ Analyse des Équipes** : Comparez le rendement collectif des différents clubs de la Botola.
- **💎 Verdict Scout** : Un outil d'aide à la décision pour évaluer la rentabilité et le potentiel d'un transfert.

## 🛠️ Stack Technique

- **Frontend** : HTML5, Vanilla CSS, JavaScript (ES6+)
- **Visualisation** : [Chart.js](https://www.chartjs.org/) pour les graphiques et radars
- **Iconographie** : [Phosphor Icons](https://phosphoricons.com/)
- **Typographie** : Inter & Space Grotesk (Google Fonts)

## 📊 Métriques Utilisées

Le système utilise des métriques avancées pour une analyse précise :
- **npxG** (Non-Penalty Expected Goals) : Qualité des occasions créées.
- **xA** (Expected Assists) : Créativité et danger généré par la passe.
- **PAdj** (Possession Adjusted) : Statistiques défensives normalisées selon la possession.
- **Passes Prog.** : Capacité à faire progresser le jeu vers l'avant.

---

## 📂 Structure du Projet

```text
├── data/               # Données CSV/JSON des joueurs par saison
├── app.js              # Logique principale et gestion de la navigation
├── analyse.js          # Moteur d'analyse statistique et percentiles
├── verdict.js          # Algorithme de recommandation de recrutement
├── career.js           # Gestion de l'historique et trajectoires
├── teams.js            # Analyse comparative des clubs
├── style.css           # Design system et composants UI
└── index.html          # Point d'entrée de l'application
```

## 👤 Contact

Développé par [@mchi0432](https://x.com/mchi0432).
Pour toute question ou demande de collaboration, n'hésitez pas à nous contacter via Twitter.

---
*Botola Scout — La donnée au service du football marocain.*
