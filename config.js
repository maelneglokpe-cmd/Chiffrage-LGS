/* Configuration de la base partagée (Supabase).
 * Laissez url et key vides : l'application fonctionne alors en local sur chaque appareil.
 * La clé "anon" (publique) est faite pour être visible ; la protection vient de la connexion
 * obligatoire et des règles de sécurité créées par supabase.sql. N'y mettez JAMAIS la clé "service_role".
 */
window.LGS_CONFIG = {
  url: "",   // ex. "https://abcdxyz.supabase.co"
  key: ""    // ex. "eyJhbGciOi..." (clé anon / publishable)
};
