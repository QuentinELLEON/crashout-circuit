# Commentaire de course

## Essayer la mise en voix

Après `npm run build` et `npm run start:local`, ouvrir **http://localhost:3001/commentateur**. **Lancer la démo** rejoue 41 secondes de course avec les mêmes événements à chaque essai. **Direct** utilise le salon courant si les spectateurs sont ouverts. **Écouter le duo** permet de comparer deux timbres avant la course. **Activer les voix** passe des sous-titres seuls à la lecture audio avec les voix françaises locales de l’appareil.

La voix du **direct** annonce l’action au moment utile. La voix d’**analyse** intervient dans les trous et donne du contexte, par exemple sur un dernier tour ou sur l’élan donné par un turbo. Un incident chasse les commentaires de remplissage. Le départ et le résultat peuvent couper une phrase. Le journal garde huit interventions.

Le commentaire suit la course réelle à partir de la télémétrie publique. Le changement de tête attend 750 ms de confirmation sur la bonne branche de piste. Pendant une panne ou la remise en piste, le classement repart d’un nouvel état observé. Le guidage, la coupure et le passage en arrière-plan mettent les voix en silence. La pause interrompt la phrase de course et permet une intervention de cabine. Les réactions trop anciennes sont écartées à la reprise.

## Caméra cabine

**Bip** tient le micro du direct. **Clac** garde la fiche de course et apporte l’analyse. Les deux marionnettes regardent leur partenaire, clignent des yeux et réagissent selon le moment : surprise à la sortie de piste, excitation au départ, concentration dans un duel et soulagement à la reprise. La bouche s’ouvre selon le texte et suit les débuts de mots fournis par certaines voix du navigateur. Les sous-titres seuls animent aussi le duo. Le réglage de mouvement réduit garde les expressions et retire les sautillements.

Dans **`/watch` → Cabine**, quatre cadrages sont disponibles.

| Cadrage | Ce que voit le spectateur |
| --- | --- |
| Masquée | La piste et ses ralentis restent à l’image. |
| Réalisation auto | Le cadrage par défaut. La cabine passe en plein écran avant les feux, pendant les pauses et après le premier plan d’arrivée. Pendant la course, elle s’incruste dans le coin le temps d’une intervention. |
| Dans un coin | Le circuit et la cabine en incrustation. |
| Plein écran | Le plan cabine choisi par le spectateur. |

Les feux et les ralentis restent prioritaires dans les quatre modes. À l’arrivée, Bip annonce le résultat confirmé par le serveur. Clac le commente, puis la régie revient au classement sur piste. Les transitions affichent la source qui prend l’antenne et respectent le réglage de mouvement réduit. `/grand-prix` utilise le même montage automatique avec sous-titres.

Une pause assez longue permet deux interventions, espacées l’une de l’autre. La cabine reprend l’ambiance affichée et habille le duo en conséquence. Dans `/commentateur`, le sélecteur **Tenue des commentateurs** permet de comparer les six versions sur la même petite course.

## Voix à essayer

| Option | Duo et expressivité | Coût et usage |
| --- | --- | --- |
| **Web Speech, essai actuel** | Sur la machine de recette, Hortense ou Julie pour le direct et Paul pour l’analyse. Le rythme et la hauteur varient selon le rôle et la situation. Le catalogue dépend de l’appareil. | Voix françaises déclarées locales par le navigateur, sans clé ni service ajouté au projet. Sous-titres si aucune voix n’est disponible. [Catalogue côté navigateur](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices) · [Origine locale d’une voix](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService) |
| **Piper, hors ligne** | **SIWIS** pour le direct, **UPMC Pierre** pour l’analyse. **UPMC Jessica** est une variante du direct à comparer. Deux timbres nets. L’intensité se travaille avec le rythme, les pauses et la prise de son. | Synthèse locale. Un essai réel a produit un extrait de 20 s à partir de cinq phrases. Les fiches indiquent CC BY 4.0 pour les données SIWIS et CC BY-SA 4.0 pour UPMC. Consulter les fiches du moteur et de chaque voix en cas de redistribution. [Moteur Piper](https://github.com/OHF-Voice/piper1-gpl) · [SIWIS](https://huggingface.co/rhasspy/piper-voices/blob/main/fr/fr_FR/siwis/medium/MODEL_CARD) · [UPMC](https://huggingface.co/rhasspy/piper-voices/blob/main/fr/fr_FR/upmc/medium/MODEL_CARD) |
| **Azure Speech F0, voix expressives** | **Denise** en `excited` pour une arrivée ou un retournement, **Henri** en style normal pour l’analyse. Les deux voix françaises proposent aussi `cheerful`. | Le niveau F0 annonce 500 000 caractères de voix neuronales par mois. Le service nécessite un compte. Pour une séance locale, préparer les phrases à l’avance évite de dépendre d’une requête réseau au moment de l’action. [Tarifs F0](https://azure.microsoft.com/en-us/pricing/details/speech/) · [Styles des voix françaises](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support) |
| **Chatterbox Multilingual, essai de préproduction** | Le modèle de langue française permet de régler l’exagération émotionnelle. Pour deux timbres cohérents, employer ses propres références vocales avec l’accord des personnes. | Modèle publié sous licence MIT. À évaluer en génération préalable, avec mesure du temps de calcul sur la machine de séance. [Fiche du modèle](https://huggingface.co/ResembleAI/chatterbox) |
| **Deux prises humaines** | Une voix vive et une voix posée. Enregistrer trois intensités sur la même phrase permet de choisir après écoute. | Deux volontaires et un micro suffisent pour un premier lot. Tester dans la salle où fonctionne la table pour régler le rapport entre jeu et commentaire. |

Le palier gratuit d’ElevenLabs peut servir à comparer des voix pour une maquette personnelle. Le fournisseur en exclut l’usage commercial et demande une attribution en cas de publication. [Conditions de publication](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform)

## Essai voix radio

Dans **`/commentateur` → Essai voix radio**, deux lecteurs comparent les mêmes répliques Piper, issues des voix françaises **SIWIS** et **UPMC Pierre**. La première écoute ajoute les effets de cabine. La deuxième garde le signal de synthèse avec les mêmes durées de parole et un niveau comparable.

- **Bip** garde un débit vif, des pauses aux moments clés et un signal plus brillant. Le filtre laisse passer environ 260 à 4 350 Hz. Une légère modulation et un bip de prise d’antenne donnent le caractère robotique.
- **Clac** parle plus lentement avec une variation réduite. Sa bande est plus étroite, autour de 365 à 3 500 Hz. La modulation et un doublage très court donnent un timbre plus métallique.
- Des souffles brefs marquent l’ouverture ou la fermeture du canal, avec un signal de fin. Les effets sont placés autour des phrases pour laisser les mots lisibles.

Piper produit des fichiers à traiter à l’avance. Le Web Speech utilisé en direct expose la voix, la hauteur, le débit et les événements de prononciation, sans fournir de signal à relier au graphe Web Audio. Pour appliquer ce son aux répliques en course, la voie la plus légère consiste à préparer un jeu d’extraits courts et à les déclencher depuis la même file éditoriale. Les deux audios intégrés servent à choisir le traitement. [API Piper](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/API_PYTHON.md) · [Web Speech](https://webaudio.github.io/web-speech-api/) · [Filtres Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/BiquadFilterNode)

## Recette de réalisation

1. Sur une même manche, comparer sous-titres seuls, voix locales et extraits préparés. Noter les mots mal prononcés, les faits que la voix aide à comprendre, les interventions encore actives au fait suivant et les phrases qu’on préfère entendre plus rarement.
2. Pendant une course, comparer le plan dans un coin et la réalisation automatique. Vérifier la lisibilité en portrait avec le panneau du vote visible, le retour au circuit à la reprise et la transition vers un replay. L’option **Cabine** utilise déjà la connexion spectateur, avec image et son sur deux réglages séparés.
3. Si la qualité dépend trop des voix de l’appareil, pré-enregistrer le petit vocabulaire récurrent. Garder les mêmes déclencheurs, la priorité et les sous-titres. Deux jeux de voix peuvent partager les mêmes répliques et être comparés sur la même démo.

## Mise au point du projet

| Priorité | Sujet | État et prochaine vérification |
| --- | --- | --- |
| 1 | Partie à quatre, sur le matériel | Les parcours téléphone et table existent. Faire une partie complète avec joystick, gyroscope, lecteur d’écran et une déconnexion volontaire. Sur la dalle, vérifier la portée et les annulations du drift de la PR #88, puis relever les temps d’image d’une longue manche. [Fiche téléphones](telephones.md) · [PR drift et fluidité](https://github.com/QuentinELLEON/crashout-circuit/pull/88) |
| 1 | Vérité du direct | Le classement au chrono traite désormais le point 0 comme l’arrivée à venir. L’annonce prend le résultat du serveur. Faire une manche avec arrêt au chrono, dépassement tardif et replay à l’écran pour évaluer la cohérence du commentaire. |
| 2 | Boucle d’aide du copilote | Les interactions classiques, hybrides et accessibles sont en place. Vérifier si une personne découvre sans explication l’armement, la fourche et le transfert du geste entre appareils. Mesurer aussi la part de trajectoire perdue pendant un regard sur le téléphone. [Scénarios et tâches coopératives](ihm-reparties/scenario-evaluation-cooperative.md) |
| 2 | Fluidité et son en séance | Les mesures serveur de la PR #88 sont locales. Relever sur la dalle et un téléphone modeste les images lentes, la mémoire après retour à l’accueil et la lisibilité des paroles quand le jeu est audible. Le mode commentateur dessine un plan 2D et n’envoie aucune synthèse au serveur. |
| 2 | Installation et suivi de recette | Le lancement local et le QR fonctionnent en automatisation. La confiance HTTPS, le gyroscope et VoiceOver/TalkBack exigent une répétition sur iPhone et Android. Consigner les appareils, les versions et le résultat dans la fiche de séance pour statuer ensuite sur les issues restantes. [Fiche de séance](sessions-de-test.md) |
| 3 | Documentation et intégration | Le README décrit les commandes actuelles et le protocole public est catalogué. La fiche `context.md` porte une consolidation plus ancienne. Réactualiser le résumé après l’arbitrage sur les deux prototypes et faire relire le catalogue. Consigner le résultat CI en plus des vérifications locales au moment de fusionner. [Catalogue public](protocole-spectateur.md) |
