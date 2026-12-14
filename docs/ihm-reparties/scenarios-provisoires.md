# Menu SCÉNARIOS provisoire : six séquences de présentation

Le menu SCÉNARIOS de la table affiche **provisoirement** six séquences (S1 à S6), dans les modes Démonstration et Évaluation. En Démonstration seulement, les deux tutoriels du copilote, **Copilote · Mode classique** (T1) et **Copilote · Mode accessibilité** (T2), précèdent ces séquences ; ils n'existent pas en Évaluation. Les anciens scénarios (N1 à N10, E1, P0) **restent dans le catalogue** : ils se lancent depuis **/admin**, et reviennent dans le menu en passant `PROVISIONAL_MENU` à `false` dans `server/scenarios/catalog/index.ts`.

Code : `server/scenarios/catalog/provisoire/` (un fichier par séquence, `pickSteps.ts` pour reprendre des étapes existantes, `menuProvisoire.ts` pour la liste). Tests : `scripts/acceptance/scenarios/scenarioProvisoires.ts`.

| Id | Séquence | Appareils | Étapes (événement réel qui valide) |
|---|---|---|---|
| S1 | **Dessiner le circuit** | Table | Placer les deux points de raccord (`anchorPlaced`) · tracer chacun sa moitié, cyan puis rose (`strokeAccepted`) · générer le circuit (`trackGenerated`) · franchir le premier portique (`checkpoint`) |
| S2 | **Conduite : téléphone et manette Wii** | Table, téléphone pilote, manette Wii | Choisir l'appareil de pilotage (`deviceChosen`) · relier la manette Wii (`wiimoteLinked`) · lancer la course (`setupConfirmed`) · diriger (`steerLeft`, `steerRight`) · passer à la pédale (`driveMode`, `pedalUsed`) · rouler librement, trois portiques |
| S3 | **Les bonus** | Table, téléphones | Zone de boost (E1) · lance-pierre (E1) · ramasser l'encre puis la lancer (N10) |
| S4 | **Écrans pilote et copilote** | Téléphones pilote et copilote | Écran du pilote : direction, pédale · écran du copilote : réserve (`pickup`), armement (`itemArmed`). À chaque étape l'autre rôle est prié de ne pas toucher et de regarder l'écran présenté |
| S5 | **Le spectateur seul : démo complète** | Spectateur, table | Le spectateur rejoint (`spectatorJoined`) · réagit (`emote`) · boost · lance-pierre · encre · panne réparée · pause (`paused`, `resumed`). Tous les rôles de jeu sont joués par des acteurs |
| S6 | **Course normale** | Table, téléphones, manette Wii | Choisir les appareils · lancer · courir jusqu'à l'arrivée (`raceFinished`) |

## Ce qui est nouveau dans le moteur

- **`wiimoteLinked`** : émis quand la table enregistre une manette Wii pour une équipe (`SetWiimote`, `server/rules/session/seatSetup.ts`). Retirer la manette n'en émet pas.
- **`raceFinished`** et **`endsRace`** : une définition de scénario peut demander que la course se termine vraiment (tours à faire, écran de résultat). Seul S6 le fait ; les autres scénarios ne terminent toujours pas la course d'eux-mêmes. L'événement est émis à la fin de la course, avec l'équipe gagnante sauf en cas d'égalité.

## Choix à relire

- **S1 se joue à la main dans les deux modes** (`drawCircuit: 'always'`) : aucun acteur ne peut tracer à la place des joueurs, la démonstration donne donc les consignes et attend les vrais gestes sur la table. Les anciens N9 et E1 dessinent seulement en Évaluation.
- **« Écrans isolés » (S4)** est compris comme un rôle à la fois : l'écran du pilote seul, puis celui du copilote seul. Les vues du pilote (périphérique, cockpit, poursuite) ne sont pas validées, car elles restent locales au téléphone.
- **« Spectateur isolé » (S5)** est compris comme une démonstration où seul le spectateur regarde et où les quatre postes de jeu sont simulés. Les caméras du spectateur (réalisateur, plan, POV, poursuite) sont un conseil dans la consigne : le serveur ne les connaît pas, elles ne valident rien.
- **S2** ne distingue pas téléphone et manette quand il valide la direction : les deux envoient les mêmes ordres de pilotage. Seule la liaison de la manette (`wiimoteLinked`) prouve qu'elle a été utilisée. Sans manette, l'étape se passe avec « Passer › ».
- Le rythme de lecture des démonstrations (`scenarioPacing.ts`) s'applique à toutes les séquences.

## Non vérifié

Rendu des cartes sur la dalle, lisibilité depuis les deux bords, liaison réelle d'une manette Wii, dessin du circuit à plusieurs doigts sur le panneau et durée réelle des séances. Les tests rejouent les événements, ils ne remplacent pas un essai sur la table.
