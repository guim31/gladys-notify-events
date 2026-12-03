# Notify.Events

Envoyez les notifications de vos scènes Gladys vers toutes les messageries que [Notify.Events](https://notify.events/) sait joindre : Telegram, Slack, Discord, Microsoft Teams, e-mail, SMS, appels vocaux, son appli mobile… Un canal Notify.Events regroupe les destinataires ; Gladys envoie au canal.

> Développée sans le matériel : vos retours sont les bienvenus. Cette intégration a été écrite d'après les clients officiels de Notify.Events, sans compte Notify.Events ; seul le refus d'un jeton inconnu a été vérifié auprès du vrai service. Dites-nous comment elle fonctionne chez vous sur [GitHub](https://github.com/guim31/gladys-notify-events/issues).

## Ce que vous obtenez

- **Un appareil par canal**, trouvé dans Découverte : dernier résultat, dernier message, date du dernier envoi réussi, et un bouton qui envoie un test.
- L'action de scène **Envoyer un message Notify.Events** : titre, message, priorité, niveau et une image facultative (un instantané de caméra, par exemple), vers un canal.
- Le déclencheur de scène **Message Notify.Events non envoyé**, pour se replier sur un autre canal ou une autre intégration.
- Le widget de tableau de bord **Notify.Events** : le dernier résultat de chaque canal et un bouton **Envoyer un message** qui ouvre un court formulaire.
- Le bouton **Envoyer un message de test** de la configuration.

## Prérequis

- Gladys 5.2.0 ou plus récent, avec un accès à Internet : tout passe par le cloud de Notify.Events (`notify.events`).
- Un compte Notify.Events. La formule gratuite permet 50 messages par mois et 2 canaux, **sans pièces jointes** : l'image demande une formule payante. Chaque message envoyé compte dans votre formule.

## Configuration

1. Sur notify.events, créez un **canal** et ajoutez ses **destinataires** (Telegram, e-mail…).
2. Dans le canal, ajoutez une **source** : choisissez **cURL** (toute source qui donne un jeton convient). Notify.Events affiche son **jeton**, 32 caractères.
3. Dans Gladys, remplissez **Canal 1 : nom** (affiché dans Gladys) et **Canal 1 : jeton de la source**, puis enregistrez. Jusqu'à cinq canaux, un jeton chacun.
4. **Langue des textes de l'intégration** choisit la langue des noms et des états des appareils, du message de test et des erreurs (français par défaut).
5. **Envoyer un message de test** envoie un message à chaque canal et dit lesquels l'ont reçu.

L'état de connexion passe au rouge quand aucun jeton n'est saisi, quand un jeton est mal formé, ou quand Notify.Events a refusé le jeton d'un canal à son dernier message.

## Les canaux dans Gladys

Ouvrez **Découverte** : chaque canal de la configuration est un appareil qui porte son nom. Ajoutez ceux que vous voulez utiliser : l'action de scène et le déclencheur proposent les canaux ajoutés. L'appareil montre le résultat du dernier message (envoyé, envoyé sans image, ou la raison de l'échec), ce message et la date du dernier envoi réussi ; son bouton envoie un test, dont le résultat s'affiche sur l'appareil.

Un canal est reconnu par sa place dans la configuration (canal 1 à 5) : déplacer un jeton vers une autre place crée un nouvel appareil.

## Scènes

**Envoyer un message Notify.Events** : choisissez le canal parmi les appareils ajoutés, puis :

- **Titre** (facultatif) et **Message** : ils acceptent les variables de la scène. Les balises `<b>`, `<i>`, `<a>` et `<br>` sont permises.
- **Priorité** : très basse, basse, normale, haute, très haute (normale si vide). Le canal peut filtrer selon la priorité, et certains destinataires sonnent plus fort.
- **Niveau** : détail, information, avis, avertissement, erreur, succès (information si vide). Certains destinataires colorent le message selon le niveau.
- **URL d'une image** (facultative) : une adresse `http://` ou `https://` que l'intégration télécharge et joint, comme l'adresse d'instantané d'une caméra (`http://utilisateur:motdepasse@camera/snapshot.jpg`, authentification Basic). 5 Mo au plus. Si l'image ne se charge pas, le message part quand même, avec une mention.

L'action échoue, en rouge, quand le message n'est pas envoyé : jeton inconnu, Notify.Events injoignable, trop de messages, message refusé (limite de la formule, pièce jointe avec la formule gratuite…). La scène continue avec ses actions suivantes.

**Message Notify.Events non envoyé** : se déclenche quand un message d'une scène, du widget ou d'un test n'a pas pu partir, au plus une fois par canal et par raison toutes les 15 minutes. Filtrez par canal et par raison ; les variables donnent le nom du canal, la raison et l'erreur.

## Tableau de bord

Ajoutez le widget **Notify.Events** : une ligne par canal avec le résultat et l'heure de son dernier message. **Envoyer un message** ouvre un formulaire : canal, titre et message. Un réglage masque le bouton.

## Limites

- Notify.Events est un service cloud : sans accès à Internet, rien ne part.
- Notify.Events n'offre aucun moyen de vérifier un jeton sans envoyer de message : un mauvais jeton se voit au premier message (ou avec **Envoyer un message de test**).
- Une intégration externe ne peut pas lire les images des caméras de Gladys : donnez l'adresse d'instantané de la caméra elle-même (ou de Frigate, d'un enregistreur…). L'authentification Digest n'est pas prise en charge.
- Les boutons d'action des messages Notify.Events (rappels) ne sont pas pris en charge.

## Dépannage

- **Notify.Events ne connaît pas ce jeton** : recopiez-le depuis la source du canal ; une source supprimée cesse aussitôt de fonctionner.
- **Message refusé** : les messages du mois de la formule sont épuisés, ou une image a été jointe avec la formule gratuite. La raison donnée par Notify.Events s'affiche entre parenthèses.
- **Envoyé sans image** : la caméra n'a pas donné son image (adresse, identifiants, code HTTP indiqué dans le message).
- Journaux : Intégrations → Notify.Events → Journaux. Les jetons n'y sont jamais écrits ; `LOG_LEVEL=debug` montre chaque message envoyé.

## Crédits

Sans lien avec Notify.Events. Notify.Events est une marque de son propriétaire. Signalez les problèmes sur [GitHub](https://github.com/guim31/gladys-notify-events/issues).
