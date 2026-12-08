# Ember — tableau de bord éditorial

Maquette autonome desktop et mobile inspirée de la direction éditoriale validée pour Ember. Elle n’importe aucun composant de production et n’appelle aucun service.

## Ouvrir

Ouvrir `index.html` dans un navigateur moderne. Le menu mobile, la date locale et l’ouverture du panneau de personnalisation sont présentés dans cette maquette ; aucune donnée de cabinet ni session n’est chargée.

## Données et règles reprises

- Les quatre KPI gardent leur calcul existant : tous les rendez-vous du jour local, les rendez-vous terminés, ceux dont le statut n’est ni terminé, annulé, absent ni quitté, et le nombre de rendez-vous en salle d’attente.
- Le graphique compte les rendez-vous sur les sept derniers jours jusqu’à aujourd’hui, par jour.
- L’anneau représente uniquement les rendez-vous terminés depuis le début du mois, répartis par type : consultation, suivi, contrôle et urgence.
- La prochaine consultation reste le rendez-vous futur planifié ou confirmé le plus proche ; son ouverture correspond à `/appointments/[id]`.
- La liste du jour reste triée par date puis par identifiant. La salle d’attente conserve l’ordre de priorité, d’arrivée et d’identifiant utilisé aujourd’hui.
- Le planning du jour, le résumé de la salle d’attente et les raccourcis gardent leurs destinations actuelles : `/calendar`, `/waiting-room`, `/patients`.
- Les nombres, noms, horaires et rendez-vous restent volontairement absents. Les tirets et états vides servent uniquement à montrer la composition sans fabriquer de données.
- Les raccourcis portent leurs routes Ember dans `data-app-route` et mènent aux zones correspondantes dans la maquette. « Ouvrir » et « Se déconnecter » restent désactivés puisqu’aucun rendez-vous ni session réelle n’est lié à cette prévisualisation.

## Points d’intégration

La page actuelle est composée de composants serveur nourris par `getDashboardData()`. L’intégration devra conserver ce contrat, les traductions française/arabe/anglaise, le fuseau `Africa/Tunis`, les liens vers le calendrier, les dossiers patients et la salle d’attente, ainsi que le lien contextuel du prochain rendez-vous. Il faudra aussi réconcilier les nouveaux tons crème/forêt avec le sélecteur de thème, la largeur de contenu et les préférences du personnalisateur Ember.
