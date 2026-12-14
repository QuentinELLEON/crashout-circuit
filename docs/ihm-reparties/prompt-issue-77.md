# Prompt d'implémentation — issue #77 (simulations de scénarios ; tutoriel conservé, bouton désactivé)

> À coller dans une nouvelle session Claude Code ouverte à la racine du dépôt. Il s'appuie sur [scenarios-demonstration.md](scenarios-demonstration.md) et [scenario-evaluation-cooperative.md](scenario-evaluation-cooperative.md).

````text
Tu travailles sur Crashout Circuit (dépôt de travail : le fork QuentinELLEON/crashout-circuit, remote origin).
Issue #77 : « Supprimer le tutoriel et à sa place mettre des simulations des différents scénarios disponibles ».
Décision de l'équipe : on **garde tout le code du tutoriel** (règles, overlay, commandes, tests) mais on **désactive son bouton** ; les simulations prennent sa place dans le menu.
Ne lis pas le lien Google Drive de l'issue : il renvoie au scénario déjà copié dans docs/ihm-reparties/scenario-evaluation-cooperative.md.

## 0. Cadre à respecter
- Lis d'abord : AGENTS.md, context.md (section « État consolidé »), docs/ihm-reparties/requis-ihm-reparties.md,
  docs/ihm-reparties/perimetres-et-scenarios.md, docs/ihm-reparties/scenarios-demonstration.md (catalogue : E1 et N1 à N9),
  docs/ihm-reparties/scenario-evaluation-cooperative.md (E1, texte fourni), puis le tutoriel actuel :
  server/modes/Tutorial.ts, server/rules/session/tutorialFlow.ts, client-shared/tutorialLessons.ts,
  client-table/ui/TutorialOverlay.ts, client-table/ui/TutorialGestures.ts, client-phone/copilot/CopilotScreen.ts,
  client-phone/pilot/PilotScreen.ts, server/net/tableCommands.ts, server/net/local/adminHttp.ts.
- Ne modifie jamais prototypes/piste-vivante.
- Git : crée la branche `77-simulations-scenarios` depuis origin/main (git fetch origin d'abord), commits en français, sans mention de Claude.
  Ne pousse jamais sur P13R04/upstream ; avant tout push ou PR vérifie `git remote -v` et utilise `--repo QuentinELLEON/crashout-circuit`.
- Taille : un .ts vise 300 lignes, jamais plus de 500 ; une fonction 60 lignes au plus, 3 niveaux d'imbrication ; 12 fichiers .ts au plus par dossier ;
  pas de fichier « utils/helpers/common ». Consulte le skill limiter-taille-fichiers et lance `npm run check:sizes`.
- Pour les règles, délègue à l'agent rules-engineer ; pour le rendu table, à render-themes ; pour les gestes, à gesture-tuner ; pour la console Oz, à oz-console ;
  pour les vérifications, à verify-runner ; pour la doc, à doc-keeper.

## 1. Ce qu'attend le cours (IHM réparties, PDF fourni)
Le module exige d'implémenter **en totalité** un ou plusieurs scénarios avec : (1) la démarche de conception centrée sur l'identification et la
**justification des territoires** (groupe, stockage, personnel, privé) par dispositif ; (2) des IHM **adaptées aux capacités de chaque dispositif** ;
(3) un système interactif **fluide** ; (4) un document de conception et d'avancement. Notions à rendre visibles : patterns de connexion, de saisie et de
déroulement ; données publiques ou privées ; transition de territoire ; association dynamique des appareils ; répartition par duplication,
complémentarité et migration ; continuité d'état, sémantique et temporelle ; surcharge ; retours d'état (enregistrement, attente, erreur, déconnecté,
serveur injoignable, reconnexion) ; itération par tranches verticales.

## 2. À construire
Un **moteur de scénarios guidés** qui prend la place du tutoriel dans le menu, et un **catalogue de simulations** qui l'utilise. Le moteur se construit **à côté** de
`server/modes/Tutorial.ts` (nouveau dossier, par exemple `server/scenarios/`) ; ne le fusionne pas dans le tutoriel et ne duplique pas ses constantes : importe-les.

### 2.1 Moteur (serveur autoritaire, données déclaratives)
- Un scénario est une donnée : `id`, titre, durée, dispositifs requis, notion du cours, liste d'étapes. Une étape contient : la consigne **par rôle**
  (pilote / copilote, par équipe), la démonstration à animer, l'**événement réel** qui la valide, la mise en place (stock, panne, objets, circuit, comme
  `Tutorial.enter`), les conditions de **retour arrière** automatique, le niveau d'aide courant (0 à 4) et un champ d'observation.
- Valide par des événements du jeu (`pickup`, `itemArmed`, `stoneWarning`, `boostGate`, `boostHit`, `trackDeformed`, `repairDone`, `carDisabled`, pose
  d'objet, connexion de poste…), **jamais par minuterie**. Ajoute les événements qui manquent (bonus volé, poste connecté ou refusé, poste repris,
  réponse à une question) et rends-les rejouables dans les tests.
- Conserve « Passer › » et journalise chaque usage avec l'étape, l'équipe et l'heure.
- **Acteurs simulés** : tout rôle non tenu par un humain peut l'être par un acteur (pilote automatique via AutomaticPilot, copilote scripté, pose d'objets
  simulée à la place d'Oz). Une personne seule doit pouvoir présenter un scénario. Deux modes explicites : **Démonstration** (acteurs simulés) et
  **Évaluation** (humains, Oz réel et invisible, aucun indice visible pour les participants).
- Journal horodaté et téléchargeable par scénario, étape, équipe et niveau d'aide.

### 2.2 Interfaces par appareil (complémentarité, pas duplication)
- **Table** : un menu **SCÉNARIOS** prend la place du bouton TUTORIEL. Elle affiche le titre, l'avancement commun des deux équipes et les repères de
  couleur ; rien de privé. Le bouton TUTORIEL est **désactivé derrière un seul réglage** (constante ou option serveur, sans suppression de code) : masqué en
  séance normale, réactivable en préparation. Les commandes `StartTutorial`, `TutorialSkip`, `TutorialRace`, `Tutorial.ts` et leurs tests restent en place et verts.
- **Téléphone pilote** : consigne minimale de son rôle, alerte prioritaire unique (jamais plus d'une à la fois).
- **Téléphone copilote** : consigne de son rôle, démonstration animée, état du stock et de l'armement.
- **Spectateur** et **/admin** : affichent le scénario en cours ; /admin peut lancer, mettre en pause, passer, télécharger le journal.
- Les consignes se partagent via `client-shared/` (généralise `tutorialLessons.ts`) pour que table et téléphones ne divergent pas.

### 2.3 Catalogue à livrer, par tranches verticales
Chaque tranche doit se jouer de bout en bout avant de passer à la suivante.
1. **Moteur + menu SCÉNARIOS + désactivation du bouton TUTORIEL** : un seul scénario de test (par exemple N1) joué de bout en bout sur table et téléphones.
   Mutualise avec le tutoriel ce qui s'y prête (table des événements de validation, consignes partagées dans `client-shared/`) sans en changer le comportement.
2. **E1 · Évaluation coopérative** (scenario-evaluation-cooperative.md) : toutes les étapes 5 à 16, durées, niveaux d'aide, séquences Oz des étapes 13 et 15
   (en mode Évaluation, la console /oz affiche à l'opérateur **uniquement** le « déroulement caché » de l'étape courante ; en mode Démonstration la pose est simulée).
3. **N1, N2, N4, N6** (connexion, privé → public et vol, deux pannes, coupure et reprise) : ce sont les plus proches du code existant.
4. **N3, N5, N8** (pose à distance, migration d'appareil, public et animateur).
5. **N7, N9** (perte d'attention, dessin à quatre mains) puis le **parcours de soutenance P0**.
Pour chaque scénario, vérifie dans le code ce que le catalogue marque **[À VÉRIFIER]** avant de t'y appuyer, et dis-moi ce qui n'est pas faisable sans matériel.

## 3. Qualité et vérification
- `npm run check` doit passer ; ajoute des scénarios d'acceptation (scripts/acceptance/) qui jouent chaque simulation en validant ses événements, et des
  tests réseau multi-rôles pour N1, N2, N3 et N6.
- Les tests d'acceptation du tutoriel (`scripts/acceptance/tutorial/`) doivent rester verts avec le bouton désactivé.
- Mets à jour README.md (section « Tutoriel guidé » : tutoriel conservé mais bouton désactivé, nouvelle section Scénarios), context.md, docs/sessions-de-test.md, docs/evaluation/ (tâches et niveaux d'aide) et
  docs/ihm-reparties/ ; écris le tableau « tâche → dispositif → territoire → justification » de chaque scénario livré (document de conception du module).
- Vérifie visuellement la table et un téléphone dans le navigateur intégré (taille mobile) avant de conclure ; ne déclare vérifié que ce que tu as vu.
  La détection tactile réelle, les LEGO et la latence sur la dalle ne sont pas testables ici : liste-les comme non vérifiés.

## 4. Décisions par défaut (modifiables)
- « Supprimer le tutoriel » = le tutoriel reste dans le code mais son bouton est désactivé ; aucune de ses étapes ne devient un scénario.
- Les téléphones sont des appareils de première classe ; la table reste jouable pour les postes qui n'ont pas de téléphone.
- Pas de nouvelle dépendance réseau ; WebSocket pour le temps réel, HTTP pour la session et le journal.

## 5. Compte rendu attendu
À la fin : ce qui est livré par scénario, ce qui est vérifié (commande et résultat), ce qui ne l'est pas, les usages de « Passer » restants,
les fichiers proches des seuils de taille, et les questions qui restent pour l'équipe.
````
