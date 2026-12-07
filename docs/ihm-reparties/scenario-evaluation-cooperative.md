# Scénario d’évaluation coopérative (texte fourni par l’équipe)

> Texte repris tel que fourni pour l’issue #77. Il décrit une séance de 22 à 25 minutes avec quatre participants, un animateur, un opérateur Magicien d’Oz et des observateurs. Il sert de **scénario E1** dans [scenarios-demonstration.md](scenarios-demonstration.md). Les noms « Pilote » et « Copilote » sont ceux du jeu ; les équipes sont Rose et Cyan.

## 1. Finalité de la séance

Cette séance vise à recueillir des informations sur :

* la compréhension générale du jeu ;
* la pertinence des rôles de Pilote et de Copilote ;
* la compréhension des modes automatique et manuel ;
* la compréhension du transfert des bonus ;
* la facilité d’utilisation des interactions multitouch et tangibles ;
* la crédibilité du lien entre les objets physiques et le jeu ;
* la compréhension des retours visuels ;
* la coopération au sein des équipes.

L’objectif est d’identifier ce qui fonctionne, ce qui pose problème et ce qui doit évoluer.

## 2. Configuration

* Quatre participants.
* Deux équipes : Rose et Cyan.
* Dans chaque équipe :
   * un Pilote dirige le véhicule et récupère les bonus ;
   * un Copilote active les bonus et agit sur le circuit.
* Un animateur présente les tâches.
* Un opérateur contrôle les fonctions relevant du Magicien d’Oz.
* Un ou plusieurs observateurs prennent des notes.

## 3. Niveaux d’aide

Les participants bénéficient toujours d’une première tentative autonome.

* Niveau 0 : aucune aide ;
* Niveau 1 : reformulation de l’objectif ;
* Niveau 2 : indication de la zone pertinente ;
* Niveau 3 : explication du geste ;
* Niveau 4 : assistance ou intervention technique.

Le niveau d’aide nécessaire est noté pour chaque tâche.

## 4. Protocole général du Magicien d’Oz

Les interactions suivantes sont entièrement simulées :

* la détection, le placement et le déplacement de l’obstacle physique ;
* la détection, le placement et le déplacement des pylônes ;
* la création de l’arc électrique ;
* l’application du ralentissement provoqué par l’arc.

### Principe d’invisibilité

Pendant le test, les participants doivent avoir l’impression que la table reconnaît directement les objets.
L’animateur ne doit donc jamais :

* annoncer que l’interaction est simulée ;
* parler de l’opérateur ;
* donner un signal visible à l’opérateur ;
* regarder ostensiblement l’opérateur après le placement d’un objet ;
* employer des formulations comme « Attendez que nous ajoutions l’obstacle » ;
* toucher l’écran pour déclencher lui-même l’effet.

L’opérateur doit :

* utiliser une interface distincte et invisible pour les participants ;
* être placé hors du champ d’attention des joueurs ;
* préparer le bon mode avant que l’objet soit posé ;
* reproduire la position de l’objet avec un délai court et régulier ;
* ne jamais afficher de curseur, menu technique ou commande de test sur la table ;
* noter chaque action et chaque correction effectuée ;
* éviter toute communication verbale avec l’animateur pendant l’interaction.

Les commandes techniques visibles sur la capture de développement doivent être masquées pendant le test.

### Répétition préalable

Avant la séance, l’équipe doit répéter :

* les zones dans lesquelles les objets peuvent être posés ;
* la correspondance entre la position physique et la position numérique ;
* le délai de réaction de l’opérateur ;
* le déplacement des objets ;
* la suppression des objets ;
* le déclenchement des collisions et ralentissements ;
* la procédure à suivre si l’opérateur perd la position d’un objet.

### Incident de simulation

Si l’opérateur ne parvient pas à reproduire correctement une position, l’animateur reste neutre et peut dire :
« Essayez de repositionner légèrement l’objet. »
Il ne doit pas révéler que le système est contrôlé manuellement.
L’incident est consigné comme une limite technique et non comme une erreur du participant.

## 5. Accueil

Durée : 1 minute

L’animateur explique :
« Vous allez tester un prototype de jeu de course collaboratif. Nous évaluons le prototype, pas vos performances. Certaines fonctions sont encore expérimentales. Signalez tout ce qui vous semble difficile, surprenant, agréable ou peu clair. »
Les participants forment les équipes Rose et Cyan et choisissent les rôles.
L’animateur ne précise pas quelles fonctions sont simulées.

## 6. Construction collaborative du circuit

Durée : 2 minutes

Consigne
« Construisez ensemble un circuit complet permettant aux deux équipes de participer à la course. »

Observations

* compréhension des zones et jonctions ;
* communication entre les joueurs ;
* utilisation du tracé fantôme ;
* erreurs de tracé ;
* compréhension des retours visuels.

Un circuit de secours peut être chargé en cas de problème technique.

## 7. Direction en mode automatique

Durée : 1 minute 30

Consigne
« Pilotes, essayez de prendre en main votre véhicule et de lui faire suivre la piste. »

Observations

* compréhension de l’avancement automatique ;
* découverte des flèches ;
* compréhension de leur sens ;
* réactivité perçue ;
* compréhension du texte « PILOTAGE AUTO ».

## 8. Passage en conduite manuelle

Durée : 2 minutes

Consigne
« Passez en conduite manuelle et faites avancer votre véhicule sur la piste. »

Déroulement attendu
Le Pilote change le mode de pilotage. Une pédale apparaît à côté des flèches.

Observations

* découverte du changement de mode ;
* compréhension du libellé ;
* découverte de la pédale ;
* utilisation simultanée de la pédale et des flèches ;
* confort et charge du Pilote.

## 9. Première course libre

Durée : 1 minute 30

Consigne
« Choisissez le mode de pilotage que vous préférez et faites progresser votre équipe. »

Observations

* mode choisi ;
* communication entre les partenaires ;
* activité du Copilote ;
* compréhension des rôles.

## 10. Création d’une zone de boost

Durée : 2 minutes 30

Déclenchement
Le véhicule d’une équipe récupère un bonus de boost. Le bonus devient utilisable par son Copilote.

Consigne
« Votre équipe vient de récupérer un bonus. Utilisez-le pour accélérer votre véhicule. »

Déroulement attendu

1. Le Pilote récupère le bonus.
2. Le Copilote active le pouvoir.
3. Il pose au moins trois doigts simultanément.
4. Chaque doigt définit un sommet.
5. Le système relie les sommets.
6. La forme devient une zone de boost.
7. Le véhicule traverse la zone et accélère temporairement.

Observations

* compréhension du transfert Pilote-Copilote ;
* nombre de doigts utilisé spontanément ;
* compréhension des sommets ;
* placement de la zone ;
* coordination avec le Pilote ;
* visibilité de l’accélération ;
* distinction entre boost et pédale.

## 11. Lance-pierre

Durée : 2 minutes

Consigne
« Votre équipe vient de récupérer un nouveau pouvoir. Essayez de l’utiliser contre l’autre véhicule. »

Observations

* compréhension du transfert du pouvoir ;
* distinction avec la zone de boost ;
* compréhension du geste à trois doigts ;
* visée ;
* compréhension de l’impact.

Le véhicule touché passe dans un état nommé panne.

## 12. Réparation coopérative

Durée : 1 minute 30

Consigne
« Votre véhicule est en panne. Remettez-le en course ensemble. »

Observations

* découverte des zones de réparation ;
* compréhension de la simultanéité ;
* coordination ;
* compréhension de la progression ;
* reprise du pilotage.

## 13. Placement d’un obstacle physique (Magicien d’Oz intégral)

Durée : 1 minute 30

Objectif d’évaluation
Déterminer si le participant croit que la table reconnaît directement l’objet et si le lien entre l’objet physique et l’obstacle numérique est crédible.

Consigne
« Utilisez cet objet pour créer un obstacle sur le parcours adverse. Modifiez ensuite sa position. »

Déroulement visible pour le participant

1. Le Copilote prend l’objet représentant le mur.
2. Il le pose dans une zone autorisée.
3. Un mur numérique apparaît au même endroit.
4. Le Copilote déplace l’objet.
5. Le mur numérique suit son déplacement.
6. Le Pilote adverse adapte sa trajectoire.

Déroulement caché pour l’opérateur

1. Activer le mode « Mur » avant que l’objet soit posé.
2. Observer la position physique choisie.
3. Créer immédiatement le mur numérique à la même position.
4. Reproduire autant que possible l’orientation de l’objet.
5. Observer tout déplacement.
6. Actualiser la position numérique sans attendre une indication de l’animateur.
7. Déclencher la collision si le véhicule touche l’obstacle.
8. Supprimer le mur uniquement lorsque le scénario le prévoit.

Précautions

* Le mur ne doit pas apparaître avant que l’objet touche la table.
* Il ne doit pas apparaître avec un délai variable ou excessif.
* Le déplacement numérique doit suivre le déplacement physique de manière crédible.
* L’objet physique et le mur ne doivent pas être visiblement décalés.
* Aucun clic, curseur ou contrôle technique ne doit être affiché.
* L’opérateur ne doit pas déplacer le mur numérique tant que l’objet physique reste immobile.

Observations

* Le participant regarde-t-il l’objet ou cherche-t-il une autre commande ?
* Semble-t-il croire que la table reconnaît l’objet ?
* Remarque-t-il un délai ou un décalage ?
* Teste-t-il volontairement la reconnaissance en soulevant ou déplaçant l’objet ?
* S’étonne-t-il de la correspondance entre les deux représentations ?
* Le Pilote réagit-il au mur numérique ?
* Un participant exprime-t-il un doute sur l’automatisation ?

Condition de passage
Le mur a été créé et déplacé, avec une réaction visible du véhicule ou du Pilote.

## 14. Adaptation de la piste

Durée : 2 minutes

Consigne
« Le passage est devenu difficile. Essayez d’aider votre Pilote à franchir cette zone. »
L’animateur ne mentionne pas immédiatement la bordure.

Observations

* recherche de solution ;
* découverte de la bordure manipulable ;
* compréhension de la modification ;
* adaptation du Pilote ;
* coopération entre les rôles.

## 15. Pylônes électriques (Magicien d’Oz intégral)

Durée : 2 minutes — séquence optionnelle

Objectif d’évaluation
Déterminer si les joueurs comprennent la relation entre les deux objets et s’ils croient que leur position est automatiquement reconnue par la table.

Consigne
« Utilisez ces deux pylônes pour créer un piège capable de ralentir un véhicule. »

Déroulement visible pour le participant

1. Le Copilote prend les deux pylônes.
2. Il place le premier à proximité du circuit.
3. Un premier pylône numérique apparaît.
4. Il place le second de l’autre côté de la piste.
5. Le second pylône numérique apparaît.
6. Un arc électrique relie les deux pylônes.
7. Le Copilote peut déplacer l’un des objets.
8. L’arc suit la nouvelle position.
9. Un véhicule traversant l’arc est ralenti.

Déroulement caché pour l’opérateur

1. Activer le mode « Arc électrique » avant la consigne.
2. Attendre que le premier objet soit posé.
3. Créer le pylône numérique A à la position correspondante.
4. Attendre que le second objet soit posé.
5. Créer le pylône numérique B à la position correspondante.
6. Activer automatiquement la liaison entre A et B.
7. Actualiser la position du pylône correspondant lorsqu’un objet est déplacé.
8. Maintenir l’arc aligné avec les deux positions physiques.
9. Déclencher le ralentissement lorsqu’un véhicule traverse visuellement l’arc.
10. Supprimer les pylônes à la fin de la séquence.

Précautions

* Un pylône numérique ne doit apparaître qu’après la pose de l’objet correspondant.
* L’arc ne doit apparaître qu’après la pose du second pylône.
* Le déplacement d’un objet doit produire une actualisation rapide et continue.
* Le ralentissement doit se déclencher exactement au franchissement de l’arc.
* Aucun élément de l’interface opérateur ne doit être visible.
* L’animateur ne doit pas annoncer le déclenchement de l’arc ou du ralentissement.

Observations

* Les participants comprennent-ils qu’il faut utiliser les deux objets ?
* Attendent-ils qu’un premier objet produise déjà un effet complet ?
* Comprennent-ils le lien entre les deux pylônes ?
* Remarquent-ils un délai ou une imprécision de position ?
* Déplacent-ils un pylône pour tester la réaction du système ?
* Le ralentissement est-il perçu au bon moment ?
* Le Pilote le distingue-t-il d’une panne ou d’un problème de pédale ?
* Un participant semble-t-il soupçonner une intervention humaine ?

Condition de passage
Les deux pylônes sont affichés, l’arc est visible et un ralentissement est observé.

## 16. Manche finale libre

Durée : 3 minutes

Consigne
« Utilisez librement ce que vous avez découvert pour terminer la course avec votre équipe. »
L’animateur n’impose ni le vainqueur, ni les pouvoirs, ni le mode de conduite.

Observations

* réutilisation de la zone de boost ;
* utilisation des objets physiques ;
* stratégies développées ;
* équilibre entre les rôles ;
* changement éventuel du mode de conduite ;
* fonctionnalités ignorées ;
* maintien de l’illusion de reconnaissance des objets.
