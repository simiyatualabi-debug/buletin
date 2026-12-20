# Passage à Google Gemini + Supabase Edge Function

## Ce qui a changé

| Fichier | Changement |
|---|---|
| `supabase/functions/read-sheet/index.ts` | **Nouveau** : Edge Function (Deno) qui appelle Gemini en REST |
| `supabase/config.toml` | `verify_jwt = false` pour `read-sheet` (voir « Sécurité ») |
| `src/lib/read-sheet.functions.ts` | Réécrit : `readSheet(input)` appelle `supabase.functions.invoke('read-sheet')` |
| `src/components/steps/StepPhotos.tsx` | Appel direct `readSheet(input)` (plus de `useServerFn`) |
| `src/lib/read-sheet.server.ts`, `src/generated/ai-gateway/` | Supprimés |
| `package.json` | Dépendance `@lovable.dev/ai-gateway` retirée |
| `AGENTS.md`, `eslint.config.js`, `.gitignore` | Mis à jour en conséquence |

`read-sheet.types.ts` est inchangé : le contrat `ReadInput` / `ReadResult` est identique.

> **Modèle : `gemini-2.0-flash` est arrêté depuis le 1er juin 2026.** La fonction utilise
> par défaut `gemini-3.6-flash` (remplaçant officiel indiqué par Google). Vous pouvez en changer
> sans toucher au code : `supabase secrets set GEMINI_MODEL=gemini-3.8-flash`.

## 1. Clé gratuite Google Gemini

1. Allez sur https://aistudio.google.com et connectez-vous avec un compte Google.
2. Menu **Get API key** → **Create API key** (créez ou choisissez un projet).
3. Copiez la clé (`AIza…`). Ne l'ajoutez jamais au dépôt Git.
4. **N'activez pas la facturation** Cloud sur ce projet : le quota gratuit devient alors une
   limite dure et vous ne pouvez rien payer par accident.

Les quotas gratuits sont affichés dans AI Studio (ils varient selon le modèle et changent
souvent). Sur le niveau gratuit, Google peut utiliser les données envoyées pour améliorer ses
produits : évitez d'y envoyer des photos que les parents/élèves n'ont pas acceptées.

## 2. Supabase : projet et CLI

Le projet actuel (`vusroacscacxbpkmqzap`) a été créé par Lovable Cloud. Si vous ne le voyez pas
dans https://supabase.com/dashboard avec votre propre compte, **créez votre propre projet
Supabase** (gratuit) et utilisez son URL / sa clé publique à l'étape 4. L'application
n'utilise Supabase que pour appeler cette fonction.

```sh
npm i -g supabase              # ou : brew install supabase/tap/supabase
supabase login
supabase link --project-ref <VOTRE_PROJECT_REF>
```

Mettez le même `<VOTRE_PROJECT_REF>` dans `supabase/config.toml` (`project_id`).

## 3. Secrets et déploiement

```sh
supabase secrets set GEMINI_API_KEY=AIza...votre_cle
supabase secrets set ALLOWED_ORIGINS=https://votre-app.vercel.app,http://localhost:3000   # recommandé
supabase functions deploy read-sheet
```

`config.toml` désactive déjà la vérification JWT pour cette fonction. Vérification :

```sh
supabase functions list
supabase functions logs read-sheet       # ou Dashboard > Edge Functions > read-sheet > Logs
```

Test local (optionnel) : copiez `supabase/.env.example` vers `supabase/.env.local`, puis
`supabase functions serve read-sheet --env-file supabase/.env.local`.

## 4. Variables d'environnement du frontend

Dans Supabase : **Project Settings > API** (ou **API Keys**).

```
VITE_SUPABASE_URL=https://<VOTRE_PROJECT_REF>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<clé publique : sb_publishable_… ou anon>
SUPABASE_URL=<même valeur que VITE_SUPABASE_URL>
SUPABASE_PUBLISHABLE_KEY=<même valeur que VITE_SUPABASE_PUBLISHABLE_KEY>
```

La clé publique peut être dans le navigateur ; la clé Gemini, elle, reste uniquement dans les
secrets Supabase. Ne mettez jamais la clé `service_role` / `sb_secret_…` dans le frontend.

Test local : créez un fichier `.env.local` avec ces variables, puis `npm install && npm run dev`.

## 5. Héberger le frontend

L'app est une app TanStack Start (rendu serveur via Nitro). Après avoir retiré la dépendance
Lovable AI Gateway, lancez une fois `bun install` (ou `npm install`) et committez le lockfile.

**Vercel (le plus simple)** : Vercel indique que les projets Lovable (TanStack Start + Nitro)
se déploient sans configuration.

1. Poussez le projet sur GitHub.
2. https://vercel.com/new → importez le dépôt (le framework est détecté).
3. Ajoutez les 4 variables de l'étape 4 (Settings > Environment Variables).
4. **Deploy**. Puis ajoutez l'URL obtenue dans `ALLOWED_ORIGINS` et relancez
   `supabase secrets set ALLOWED_ORIGINS=...`.

**Cloudflare** ou **Netlify** : possibles, mais TanStack Start demande un plugin Vite dédié
(`@cloudflare/vite-plugin` + `wrangler.jsonc`, ou `@netlify/vite-plugin-tanstack-start`), alors
que ce projet utilise la configuration `@lovable.dev/vite-tanstack-config`. Je n'ai pas pu
tester ces deux cibles ici : commencez par Vercel.

Rappel : les modèles Excel doivent rester dans `public/templates/` (ils sont servis tels quels).

## Sécurité (à connaître)

L'application n'a pas de connexion utilisateur, donc la fonction est appelable par quiconque
connaît l'URL du projet et la clé publique. Garde-fous en place : validation stricte
(≤ 4 images JPEG/PNG/WebP, tailles limitées), `ALLOWED_ORIGINS` pour les navigateurs, et
facturation Gemini désactivée (au pire, le quota gratuit est consommé). `ALLOWED_ORIGINS` ne
bloque pas un script non-navigateur. Si l'abus devient un problème, ajoutez une connexion
(Supabase Auth) et repassez `verify_jwt = true`.

## Dépannage

| Symptôme | Cause probable |
|---|---|
| « La lecture de la photo a échoué » | Secret absent/invalide : voir `supabase functions logs read-sheet` |
| Erreur CORS dans la console | URL du site absente de `ALLOWED_ORIGINS` |
| « Trop de demandes » | Limite par minute atteinte : attendre ~1 min |
| « Le crédit IA … est épuisé » | Quota **journalier** gratuit atteint (se réinitialise chaque jour) |
| 404 du modèle dans les logs | Modèle retiré : `supabase secrets set GEMINI_MODEL=...` |
