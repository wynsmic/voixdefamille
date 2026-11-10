# Bavardises : fiche d'investigation (10/11/2026)

Légende : **[vérifié]** = constaté directement (site, bundle JS, DNS, registre) ; **[déclaratif]** = dit par Bavardises sur son site ; **[non vérifié]** = déduction ou source indirecte.

## 0. Domaines

- `bavardises.fr` : **domaine parqué GoDaddy** (page JS → `/lander`, NS domaincontrol). Ce n'est pas le site. [vérifié]
- Site réel : **https://bavardises.com** (« La maison d'édition des familles »). [vérifié]
- Application client : **https://raconter.bavardises.com** (connexion `/signin`). [vérifié]

## 1. Fonctionnement

### Parcours

1. Achat d'un format sur bavardises.com (ou code cadeau / coffret). Accès à la plateforme web valable 24 mois. [déclaratif, FAQ]
2. « Faisons connaissance » : questionnaire d'onboarding (projet, personne au cœur du livre, tutoiement ou vouvoiement, motivation). **L'équipe personnalise ensuite le questionnaire** à la main. [déclaratif + routes `/(demarrage)/faisons-connaissance`, chaînes UI « Questions sous forme de tutoiement ou de vouvoiement ? », vérifié dans le bundle]
3. Rédaction : environ 100 questions réparties en chapitres et sous-chapitres. Chaque question a un exemple de réponse en infobulle. Ajout de photos (100 et plus). Il est demandé de répondre à au moins 50 % des questions. [déclaratif]
4. Relecture : l'utilisateur clique sur « Valider mes questions pour relecture ». Message affiché : « Votre carnet est en cours de relecture ! Nous prenons le soin de bien tout relire. » [vérifié, bundle]
5. Maquette (BAT) : envoyée sous environ 5 jours ouvrés. Elle se relit dans l'application (`/[project]/revision`, visionneuse PDF pdf.js). L'utilisateur clique sur la maquette pour la commenter, puis « Valider la maquette ». Plusieurs tours sont possibles (« Une nouvelle maquette se prépare »). [vérifié, bundle + FAQ]
6. Impression en France (imprimeur PEFC / Imprim'Vert, non nommé) et envoi par Colissimo. Délai : 15 jours ouvrés maximum après validation de la maquette. [déclaratif]

### Qui répond ?

- L'aîné seul **ou** la famille. Le site recommande de « réaliser les interviews en famille ». [déclaratif]
- Collaboration : l'ancienne FAQ dit de « partager vos identifiants » avec les proches. La V2 de l'application permet d'**inviter des co-auteurs par e-mail** (route `/api/[project]/add-authors`, chaînes « Invitations envoyées », « Connectez-vous pour collaborer avec d'autres personnes (famille, amis, collègues) »). L'édition collaborative se fait **en temps réel avec Yjs** via un Cloudflare Worker (`bavardises-party.otarie.workers.dev`, de type PartyKit). [vérifié, bundle]

### Réponses orales : comment ?

- **Pas d'enregistreur audio dans l'application.** Les bundles JS ne contiennent ni `MediaRecorder` ni `getUserMedia`, ni aucun SDK de transcription (Deepgram, AssemblyAI, Whisper, OpenAI, ElevenLabs, Gladia…). Les types MIME audio présents viennent d'une bibliothèque de détection de type de fichier (validation des uploads). [vérifié, 66 chunks crawlés depuis l'entrée SvelteKit, toutes les routes couvertes]
- La FAQ le dit explicitement : il faut « un accès micro si vous souhaitez répondre à certaines questions avec **le mode dictée de votre clavier** ». L'« oral » se résume donc à la **dictée native de l'OS ou du clavier** (iOS, Android, Windows ou macOS) dans un champ texte. Pas de téléphone, pas de WhatsApp, pas d'application mobile native. [vérifié, FAQ + bundle]

### IA ?

- FAQ : « Est-ce qu'une intelligence artificielle réécrit mon histoire ? **Non.** Bavardises utilise des outils pour faciliter le travail, mais votre récit reste le vôtre. » [déclaratif, page /pages/creer-son-livre-de-souvenirs]
- Aucune IA côté client. D'éventuels outils internes côté back-office (correcteur, LLM pour la relecture) sont possibles mais **non vérifiés**. Le studio prestataire (otarie.studio) affiche une offre « Conseil / stratégie IA ».
- Illustrations du carnet : il s'agit d'une **mise en page avec les photos du client** et de choix de personnalisation (couleur de thème, photo de couverture, titre). Rien n'indique d'illustrations générées. [déclaratif]
- Travail humain : correction orthographe et syntaxe pour tous les formats. Pour le format livre, il y a en plus un vrai travail d'édition avec échanges. La mise en page est faite par l'équipe. [déclaratif]

### Formats et prix (Shopify `products.json`, 10/11/2026) [vérifié]

| Produit                                                                                                                                                  | Prix                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Carnets de souvenirs (origines & enfance, vie de famille, vie pro, passions & voyages, recettes, « une photo une histoire ») : A5 souple, jusqu'à 100 p. | 95 € (1 ex.) ; 125 € (2 ex.) ; 195 € (5 ex.) ; ebook PDF 49 €        |
| Carnet de voyage                                                                                                                                         | 95 / 125 / 155 € selon la durée                                      |
| Carnet de naissance (A5 rigide)                                                                                                                          | 120 €                                                                |
| Livre de cousinade                                                                                                                                       | 120 €                                                                |
| Livre biographique solo (A4 rigide, pages illimitées, 6 chapitres)                                                                                       | 450 €                                                                |
| Livre biographique couple                                                                                                                                | 595 €                                                                |
| Édition de manuscrit (sur devis)                                                                                                                         | ex. 595 € (A5, 100 p., 5 ex.) ; 795 € ; 1 250 € (A4, 150 p., 10 ex.) |
| Réimpressions                                                                                                                                            | 35 €/carnet, 40 €/carnet naissance, 70 €/livre                       |
| Coffret cadeau (site)                                                                                                                                    | 95 € (livret de présentation + code de 95 €), « épuisé » au 10/11    |
| Carte cadeau digitale                                                                                                                                    | 50 à 200 €                                                           |

- Papier intérieur : couché mat 135 g couleur ; couverture finition « soft touch ». [déclaratif]
- **Nature & Découvertes** : « Créez le livre souvenirs de vos proches », **125 €**, vendu par Bavardises comme vendeur partenaire de la marketplace. Le coffret contient un code d'activation, qu'on utilise sur bavardises.com pour choisir l'un des 6 carnets. [vérifié, fiche N&D] L'écart avec les 95 € du site est probablement la marge marketplace et/ou une version avec plus d'exemplaires. **[non vérifié]**

## 2. Stack technique

| Couche                                                               | Constat                                                                                                                                                                                                                                                       | Statut                                                       |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Site vitrine / e-commerce                                            | **Shopify**, thème Sense 15.4.1 (« Version revue avec mission de marque (avril 2026) »), Shopify Payments + PayPal, app Shopify « smind » (sliders)                                                                                                           | vérifié (HTML, `server-timing`, `Shopify.theme`)             |
| Application `raconter.bavardises.com`                                | **SvelteKit (Svelte 5)** sur **Cloudflare Pages** (`bavardises.pages.dev`), sveltekit-superforms, bits-ui                                                                                                                                                     | vérifié (headers `x-sveltekit-*`, CNAME)                     |
| CMS / contenus                                                       | **Sanity** (projet `iym5tp8v`), images via `images.otarie.co/bavardises`                                                                                                                                                                                      | vérifié (bundle)                                             |
| Temps réel                                                           | **Yjs** + Cloudflare Worker `bavardises-party.otarie.workers.dev`                                                                                                                                                                                             | vérifié                                                      |
| Backend / API                                                        | `app.bavardises.com` → VPS **OVH** (141.94.250.39, `vps-…ovh.net`). Mentions légales : « application web hébergée par OVH »                                                                                                                                   | vérifié (DNS + mentions)                                     |
| Monitoring                                                           | **Sentry**                                                                                                                                                                                                                                                    | vérifié (bundle)                                             |
| PDF / images                                                         | pdf.js (relecture de la maquette), pica / image-blob-reduce (redimensionnement des photos côté client), module WASM (probablement décodage d'images)                                                                                                          | vérifié / WASM non identifié                                 |
| E-mail                                                               | **Microsoft 365** (MX `bavardises-com.mail.protection.outlook.com`, SPF outlook)                                                                                                                                                                              | vérifié (DNS)                                                |
| Vérifications                                                        | 2 × google-site-verification, MS verifydomain                                                                                                                                                                                                                 | vérifié                                                      |
| Registrar / DNS                                                      | GoDaddy (domaincontrol)                                                                                                                                                                                                                                       | vérifié                                                      |
| Développement                                                        | Le studio **Otarie** (otarie.co → otarie.studio, « studio digital… Design applicatif, Développement sur-mesure, Conseil IA ») héberge les assets et le worker de Bavardises. L'application est donc très probablement **développée par cette agence externe** | infrastructure vérifiée, relation contractuelle non vérifiée |
| Sous-traitants cités (politique de confidentialité de novembre 2022) | Shopify, OVH, Shopify Payments, imprimeur, transporteurs, « CRM » sans nom. **Aucun fournisseur IA ou de transcription n'est mentionné**                                                                                                                      | vérifié                                                      |

## 3. Société

- Entité juridique : **TWENTY TWENTY SAS(U)**, SIREN **921 245 866**. Créée le **11/10/2022**, NAF 62.01Z (programmation informatique), capital 3 000 €. Présidente : **Laetitia COURRIER**. Effectif : tranche « 01 » (1 ou 2 salariés, 2024). Siège actuel : B3 Village by CA, rue de la Société Française, **18100 Vierzon** (les mentions légales indiquent encore 47 rue Sarrebourg, Bourges). [vérifié, API recherche-entreprises]
- Les produits Shopify « biographie-solo/couple » datent de **2021**, donc l'activité a démarré avant la création de la SAS (peut-être en nom propre). [non vérifié]
- Fondatrice : Laetitia Courrier, ancienne responsable marketing produit dans une maison de luxe. Projet né pendant le confinement de 2020 (elle vivait alors à Londres). [déclaratif, « Qui sommes-nous »]
- Soutiens : incubée au **B3 Village by CA Vierzon** depuis septembre 2023 (incubateur cofondé par Éric Larchevêque) ; CCI du Cher. Début 2024 : **subvention Bpifrance** et **prêt d'honneur innovation Initiative Centre-Val de Loire** (FEDER / Région). Ces fonds ont financé la **V2 de la plateforme** (lancée « juste avant Noël », donc fin 2023 ou fin 2024) et un « renfort d'équipe ». Pas de levée de fonds en equity connue. [déclaratif, blog]
- Presse : chronique de Marine Baousson sur France Inter (« Jusqu'ici tout va bien », coffret testé pour la fête des pères) ; carnet de naissance présenté dans _La Maison des Maternelles_ (France TV) ; interview sur bonjoursenior.fr. Note Google affichée : 5/5. [déclaratif ou indirect]
- Distribution : site en direct + marketplace Nature & Découvertes. [vérifié]

## 4. Offres d'emploi

- **Aucune offre trouvée.** WTTJ, LinkedIn et Indeed répondent 403 en accès direct, et les recherches web « Bavardises + stage / alternance / développeur » ne remontent rien. Le site n'a pas de page carrières. [vérifié dans la limite de ces sources ; LinkedIn non consultable sans authentification]
- Cohérent avec une structure de 1 ou 2 salariés et un développement sous-traité.

## 5. Ce que ça signifie pour nous

- **Positionnement** : « maison d'édition des familles », avec un **service humain** fort (questionnaire personnalisé à la main, relecture et correction, mise en page, plusieurs tours de BAT). Le web sert d'outil de saisie et rien de plus. Le prix d'entrée (95 €) se situe dans la même zone que nous, mais le haut de gamme (450 à 1 250 €) repose sur le travail humain.
- **Oral = point faible** : il se limite à la dictée du clavier dans un champ texte. Pas de capture de la voix, pas d'appel, pas de conservation de l'audio, pas de mise en forme d'une parole. Un aîné qui « bavarde » doit quand même être devant un écran. **C'est exactement l'espace d'un produit vocal et téléphonique.**
- **Pas d'IA revendiquée**, et même une réponse rassurante de type anti-IA dans la FAQ. Un concurrent qui utilise l'IA devra soigner le message « votre voix reste la vôtre ». C'est aussi un indice de ce que le public cible craint.
- **Canal retail validé** : un coffret cadeau physique avec code, vendu 125 € chez Nature & Découvertes, montre qu'une jeune pousse d'une ou deux personnes peut entrer dans ce canal comme vendeur de marketplace.
- **Taille** : micro-entreprise financée par subventions et prêts d'honneur, avec un développement externalisé (studio Otarie). Elle ne menace pas sur la technologie ; sa force tient à l'éditorial et au canal cadeau.
- **Nom** : « Bavardises » est pris (bavardises.com en exploitation, bavardises.fr parqué). À éviter, ainsi que les variantes proches de « bavard-* ».

## Sources

- https://bavardises.com/ ; /pages/la-plateforme-bavardises ; /pages/les-formules-bavardises ; /pages/foire-aux-questions-faq ; /pages/creer-son-livre-de-souvenirs ; /pages/edition-de-manuscrit ; /pages/qui-sommes-nous ; /pages/mentions-legales ; /pages/politique-de-confidentialite ; /products/coffret-cadeau ; /products.json
- https://bavardises.com/blogs/les-coulisses-de-bavardises/bavardises-accelere-son-developpement-grace-au-soutien-de-la-bpi-et-d-initiative-centre-val-de-loire
- https://bavardises.com/blogs/les-coulisses-de-bavardises/eric-larcheveque
- https://bavardises.com/blogs/les-coulisses-de-bavardises/bavardises-sur-france-inter-avec-marine-baousson
- https://raconter.bavardises.com/ (HTML + bundles `_app/immutable/*`)
- https://www.natureetdecouvertes.com/livres-loisirs/ateliers-box-sejours/box-sejours/creez-le-livre-souvenirs-de-vos-proches-98305560
- https://recherche-entreprises.api.gouv.fr/search?q=921245866
- https://www.bonjoursenior.fr/actualites/interview-lapplication-bavardises-creer-un-livre-pour-raconter-son-histoire-de-vie (403, non lu)
- https://otarie.studio/
- DNS : `dig MX/TXT/NS bavardises.com`, `dig raconter/app.bavardises.com`
