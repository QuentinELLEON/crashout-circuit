# Menu SCÉNARIOS provisoire : cinq séquences de présentation

Le menu SCÉNARIOS de la table affiche **provisoirement** cinq séquences (S1 à S5) en Démonstration, et quatre en Évaluation (S3 n'y figure pas). En Démonstration seulement, les deux tutoriels du copilote, **Copilote · Mode classique** (T1) et **Copilote · Mode accessibilité** (T2), précèdent ces séquences ; ils n'existent pas en Évaluation. Les anciens scénarios (N1 à N10, E1, P0) **restent dans le catalogue** : ils se lancent depuis **/admin**, et reviennent dans le menu en passant `PROVISIONAL_MENU` à `false` dans `server/scenarios/catalog/index.ts`.

Code : `server/scenarios/catalog/provisoire/` (un fichier par séquence, `pickSteps.ts` pour reprendre des étapes existantes, `menuProvisoire.ts` pour la liste). Tests : `scripts/acceptance/scenarios/scenarioProvisoires.ts`.

| Id | Séquence | Appareils | Étapes (événement réel qui valide) |
|---|---|---|---|
| S1 | **Dessiner le circuit** | Table | Placer les deux points de raccord (`anchorPlaced`) · tracer chacun sa moitié, cyan puis rose (`strokeAccepted`) · générer le circuit (`trackGenerated`) · toucher **LANCER LA COURSE** sur l'écran de départ (`raceLaunched`), ce qui termine le scénario |
| S2 | **Conduite : téléphone et manette Wii** | Table, téléphone pilote, manette Wii | Choisir l'appareil de pilotage (`deviceChosen`) · relier la manette Wii (`wiimoteLinked`) · lancer la course (`setupConfirmed`) · diriger (`steerLeft`, `steerRight`) · passer à la pédale (`driveMode`, `pedalUsed`) · rouler librement, trois portiques |
| S3 | **Bonus : poulpe** | Table, téléphone du pilote cyan | Un seul joueur : rose, simulée, ramasse l'encre (`pickup`) puis la lui lance (`inkSplat` sur cyan) ; le joueur répond à la question sur sa tache. Démonstration seulement |
| S4 | **Le spectateur seul : démo complète** | Spectateur, table | Le spectateur rejoint (`spectatorJoined`) · réagit (`emote`) · boost · lance-pierre · encre · panne réparée · pause (`paused`, `resumed`). Tous les rôles de jeu sont joués par des acteurs |
| S5 | **Course normale** | Table, téléphones, manette Wii | Choisir les appareils · lancer · courir jusqu'à l'arrivée (`raceFinished`) |

## Ce qui est nouveau dans le moteur

- **`wiimoteLinked`** : émis quand la table enregistre une manette Wii pour une équipe (`SetWiimote`, `server/rules/session/seatSetup.ts`). Retirer la manette n'en émet pas.
- **`raceFinished`** et **`endsRace`** : une définition de scénario peut demander que la course se termine vraiment (tours à faire, écran de résultat). Seul S5 le fait ; les autres scénarios ne terminent toujours pas la course d'eux-mêmes. L'événement est émis à la fin de la course, avec l'équipe gagnante sauf en cas d'égalité.
- **`raceLaunched`**, **`endsAtLaunch`** et l'étape `ready` : sur l'écran où le circuit est prêt, le bouton de départ est nommé **LANCER LA COURSE** ; son appui valide la dernière étape de S1 et clôt le scénario, **sans démarrer la course** (la course est celle de S5). L'appui est ignoré tant que le circuit se présente.
- **`demoOnly`** : un scénario dont l'adversaire est simulé (S3) n'a pas de mode Évaluation, car sans acteurs personne ne jouerait rose. Il n'apparaît pas dans le menu Évaluation et ne démarre pas dans ce mode.
- **`focusTeam`** : met en avant le poste d'une équipe même quand l'attente porte sur l'autre, pour que le joueur seul lise sa consigne sur son téléphone pendant que rose agit.

## Choix à relire

- **S1 se joue à la main dans les deux modes** (`drawCircuit: 'always'`) : aucun acteur ne peut tracer à la place des joueurs, la démonstration donne donc les consignes et attend les vrais gestes sur la table. Les anciens N9 et E1 dessinent seulement en Évaluation.
- **S1 s'arrête au départ** : le bouton **LANCER LA COURSE** ne démarre pas de course, il ferme le scénario sur l'écran « SCÉNARIO TERMINÉ ». Pour courir sur un circuit dessiné, il faudrait faire passer la partie du scénario à une course libre (non fait).
- **S3, joueur seul** : le joueur est le pilote cyan, sur son téléphone ; les trois autres postes sont joués par des acteurs, et c'est le joueur lui-même qui répond à la question finale. Sans téléphone connecté, tout est simulé et la démonstration se déroule seule.
- **Numérotation** : l'ancien S3 (les bonus) et l'ancien S4 (écrans pilote et copilote) sont retirés ; le spectateur passe de S5 à S4 et la course normale de S6 à S5. Les étapes de boost et de lance-pierre (E1) restent lançables depuis /admin.
- **« Spectateur isolé » (S4)** est compris comme une démonstration où seul le spectateur regarde et où les quatre postes de jeu sont simulés. Les caméras du spectateur (réalisateur, plan, POV, poursuite) sont un conseil dans la consigne : le serveur ne les connaît pas, elles ne valident rien.
- **S2** ne distingue pas téléphone et manette quand il valide la direction : les deux envoient les mêmes ordres de pilotage. Seule la liaison de la manette (`wiimoteLinked`) prouve qu'elle a été utilisée. Sans manette, l'étape se passe avec « Passer › ».
- Le rythme de lecture des démonstrations (`scenarioPacing.ts`) s'applique à toutes les séquences.

## Accueil sans QR

L'accueil n'affiche plus le panneau « Jouer sur téléphone » (QR commun, code de salon, état des quatre places) ni le lien « Lien joueurs » des réglages. Les QR des postes et celui des spectateurs restent sur l'**écran de préparation** (bouton COURSE), et `/play` accepte toujours le code de salon saisi à la main.

## Non vérifié

Rendu des cartes sur la dalle, lisibilité depuis les deux bords, bouton **LANCER LA COURSE** lu des deux côtés, liaison réelle d'une manette Wii, dessin du circuit à plusieurs doigts sur le panneau, tache d'encre sur un vrai téléphone et durée réelle des séances. Les tests rejouent les événements, ils ne remplacent pas un essai sur la table.
