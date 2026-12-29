export type Lang = "en" | "ar" | "es" | "fr" | "de";
export type Dict = Record<string, string>;

type PatternRule = [RegExp, (m: RegExpMatchArray) => string];

export const TRANSLATION_CACHE_LIMIT = 2000;

const ARABIC_PLURAL_RULES = new Intl.PluralRules("ar");

const ARABIC_FROM_KEY_BY_CATEGORY: Record<Intl.LDMLPluralRule, string> = {
  zero: "from {count} visitors (other)",
  one: "from {count} visitor",
  two: "from {count} visitors (two)",
  few: "from {count} visitors (few)",
  many: "from {count} visitors (many)",
  other: "from {count} visitors (other)",
};

const ARABIC_UNIQUE_KEY_BY_CATEGORY: Record<Intl.LDMLPluralRule, string> = {
  zero: "{count} unique visitors (other)",
  one: "{count} unique visitor",
  two: "{count} unique visitors (two)",
  few: "{count} unique visitors (few)",
  many: "{count} unique visitors (many)",
  other: "{count} unique visitors (other)",
};

const FROM_VISITORS_RE = /^from (\d[\d.,\u00a0\u202f ]*) visitors?$/;
const UNIQUE_VISITORS_RE = /^(\d[\d.,\u00a0\u202f ]*) unique visitors?$/;

const PATTERN_TABLES: Record<
  Exclude<Lang, "en">,
  ReadonlyArray<[RegExp, (m: RegExpMatchArray, dict: Dict) => string]>
> = {
  ar: [
    [
      /^Your page lives at \/(.+)$/,
      (m, dict) => `${dict["Your page lives at"]} \u2066/${m[1]}\u2069`,
    ],
    [
      /^We sent a 6-digit code to (.+)\. Enter it to activate your account\.?$/,
      (m) => `أرسلنا رمزًا من 6 أرقام إلى ${m[1]}. أدخله لتفعيل حسابك`,
    ],
    [
      /^Enter the 6-digit code we sent to (.+?)\.?$/,
      (m) => `أدخل الرمز المكون من 6 أرقام الذي أرسلناه إلى ${m[1]}`,
    ],
    [/^Resend code in (\d+)s$/, (m) => `إعادة إرسال الرمز خلال ${m[1]} ث`],
    [/^Resend email in (\d+)s$/, (m) => `إعادة إرسال البريد خلال ${m[1]} ث`],
    [/^We sent a confirmation link to (.+)$/, (m) => `أرسلنا رابط تأكيد إلى ${m[1]}`],
    [/^Confirmation email resent to (.+)$/, (m) => `أُعيد إرسال بريد التأكيد إلى ${m[1]}`],
    [/^Bio must be (\d+) characters or fewer$/, (m) => `يجب ألا تتجاوز النبذة ${m[1]} حرفًا`],
    [
      /^Nobody has claimed \/(.+) yet\. It could be yours\.?$/,
      (m) => `لم يحجز أحد \u2066/${m[1]}\u2069 بعد. يمكنك حجزه`,
    ],
    [
      /^Live performance for \/(.+) — your own visits excluded\.?$/,
      (m) => `الأداء المباشر لصفحتك \u2066/${m[1]}\u2069 — زياراتك غير محسوبة.`,
    ],
    [
      /^Deleting your account is permanent\. Your page at \/(.+), your links, photos, and analytics will be removed for good\.?$/,
      (m) => `حذف حسابك نهائي. ستُحذف صفحتك \u2066/${m[1]}\u2069 وروابطك وصورك وإحصائياتك نهائيًا.`,
    ],
    [
      /^Deleting your account is permanent\. Your page at \/(.+), your links and your picture are removed for good and cannot be recovered\.?$/,
      (m) =>
        `حذف حسابك نهائي. ستُحذف صفحتك على \u2066/${m[1]}\u2069 وروابطك وصورتك ولا يمكن استعادتها`,
    ],
    [
      /^This can't be undone\. Your page at \/(.+) will stop working immediately\. You may be asked to re-confirm your Google sign-in before deletion\.?$/,
      (m) =>
        `لا يمكن التراجع عن هذا. ستتوقف صفحتك على \u2066/${m[1]}\u2069 عن العمل فورًا. قد يُطلب منك إعادة تأكيد تسجيل دخولك عبر Google قبل الحذف.`,
    ],
    [
      /^This can't be undone\. Your page at \/(.+) will stop working immediately\.?$/,
      (m) => `لا يمكن التراجع عن هذا. ستتوقف صفحتك على \u2066/${m[1]}\u2069 عن العمل فورًا`,
    ],
    [
      /^As soon as you confirm your email(?: for \/(.+?))?, we'll continue automatically to your profile\. Check your spam folder if you don't see it within a minute\.?$/,
      (m) =>
        `بمجرد تأكيد بريدك الإلكتروني${m[1] ? ` لصفحة \u2066/${m[1]}\u2069` : ""}، سننتقل تلقائيًا إلى ملفك الشخصي. تحقّق من مجلد الرسائل غير المرغوب فيها إذا لم يصلك خلال دقيقة.`,
    ],
    [
      /^(\d+)\/(\d+) — clear the field to remove your bio\.?$/,
      (m) => `${m[1]}/${m[2]} — امسح الحقل لإزالة نبذتك`,
    ],
    [/^Type "(.+)" to confirm$/, (m) => `اكتب "${m[1]}" للتأكيد`],
    [/^Notifications \((\d+)\)$/, (m) => `الإشعارات (${m[1]})`],
    [/^Delete notification: (.+)$/, (m) => `حذف الإشعار: ${m[1]}`],
    [/^See all \((\d+) countries\)$/, (m) => `عرض الكل (${m[1]} دولة)`],
    [/^(\d[\d.,\u00a0\u202f ]*) views · (.+)$/, (m) => `${m[1]} زيارة · ${m[2]}`],
    [/^Views by country: (.+)$/, (m) => `الزيارات حسب الدولة: ${m[1]}`],
    [/^Edit (.+)$/, (m) => `تعديل ${m[1]}`],
    [/^Delete your (.+) link\?$/, (m) => `حذف رابط ${m[1]}؟`],
    [/^Delete “(.+)”\?$/, (m) => `حذف «${m[1]}»؟`],
    [/^Delete (.+)$/, (m) => `حذف ${m[1]}`],
    [/^(.+) link deleted\.?$/, (m) => `تم حذف رابط ${m[1]}`],
    [/^(.+) updated\.?$/, (m) => `تم تحديث ${m[1]}`],
    [/^Enter a valid link, like (.+)$/, (m) => `أدخل رابطًا صحيحًا مثل ${m[1]}`],
    [/^That doesn't look like a (.+) link$/, (m) => `لا يبدو هذا كرابط ${m[1]} صحيح`],
    [
      /^Add your (.+) profile path, not just the site$/,
      (m) => `أضف مسار حسابك على ${m[1]} وليس رابط الموقع فقط`,
    ],
    [
      /^Find every social account of @(.+) in one place, or scan their QR code$/,
      (m) => `اعثر على جميع حسابات @${m[1]} في مكان واحد أو امسح رمز QR الخاص به`,
    ],
    [
      /^Yes\. You can add (\d+) platforms including (.+?)\.?$/,
      (m) => `نعم. يمكنك إضافة ${m[1]} منصة، منها ${m[2]}`,
    ],
    [/^About (.+)$/, (m, dict) => `حول ${dict[m[1]!] ?? m[1]}`],
  ],
  fr: [
    [/^Your page lives at \/(.+)$/, (m) => `Votre page est accessible à /${m[1]}`],
    [
      /^We sent a 6-digit code to (.+)\. Enter it to activate your account\.?$/,
      (m) =>
        `Nous avons envoyé un code à 6 chiffres à ${m[1]}. Saisissez-le pour activer votre compte.`,
    ],
    [
      /^Enter the 6-digit code we sent to (.+?)\.?$/,
      (m) => `Saisissez le code à 6 chiffres envoyé à ${m[1]}`,
    ],
    [/^Resend code in (\d+)s$/, (m) => `Renvoyer le code dans ${m[1]} s`],
    [/^Resend email in (\d+)s$/, (m) => `Renvoyer l'e-mail dans ${m[1]} s`],
    [
      /^We sent a confirmation link to (.+)$/,
      (m) => `Nous avons envoyé un lien de confirmation à ${m[1]}`,
    ],
    [/^Confirmation email resent to (.+)$/, (m) => `E-mail de confirmation renvoyé à ${m[1]}`],
    [
      /^Bio must be (\d+) characters or fewer$/,
      (m) => `La bio ne doit pas dépasser ${m[1]} caractères`,
    ],
    [
      /^Nobody has claimed \/(.+) yet\. It could be yours\.?$/,
      (m) => `Personne n'a encore réservé /${m[1]}. Il peut être à vous.`,
    ],
    [
      /^Live performance for \/(.+) — your own visits excluded\.?$/,
      (m) => `Performances en direct de /${m[1]} — vos propres visites exclues.`,
    ],
    [
      /^Deleting your account is permanent\. Your page at \/(.+), your links, photos, and analytics will be removed for good\.?$/,
      (m) =>
        `La suppression est définitive. Votre page /${m[1]}, vos liens, photos et statistiques seront supprimés pour toujours.`,
    ],
    [
      /^Deleting your account is permanent\. Your page at \/(.+), your links and your picture are removed for good and cannot be recovered\.?$/,
      (m) =>
        `La suppression est définitive. Votre page /${m[1]}, vos liens et votre photo seront supprimés sans récupération possible.`,
    ],
    [
      /^This can't be undone\. Your page at \/(.+) will stop working immediately\. You may be asked to re-confirm your Google sign-in before deletion\.?$/,
      (m) =>
        `Action irréversible. Votre page /${m[1]} cessera immédiatement de fonctionner. Il pourra vous être demandé de confirmer à nouveau votre connexion Google avant la suppression.`,
    ],
    [
      /^This can't be undone\. Your page at \/(.+) will stop working immediately\.?$/,
      (m) => `Action irréversible. Votre page /${m[1]} cessera immédiatement de fonctionner.`,
    ],
    [
      /^As soon as you confirm your email(?: for \/(.+?))?, we'll continue automatically to your profile\. Check your spam folder if you don't see it within a minute\.?$/,
      (m) =>
        `Dès que vous aurez confirmé votre e-mail${m[1] ? ` pour /${m[1]}` : ""}, vous serez redirigé automatiquement vers votre profil. Vérifiez vos spams si vous ne le recevez pas d'ici une minute.`,
    ],
    [
      /^(\d+)\/(\d+) — clear the field to remove your bio\.?$/,
      (m) => `${m[1]}/${m[2]} — videz le champ pour supprimer votre bio.`,
    ],
    [/^Type "(.+)" to confirm$/, (m) => `Tapez « ${m[1]} » pour confirmer`],
    [/^Notifications \((\d+)\)$/, (m) => `Notifications (${m[1]})`],
    [/^Delete notification: (.+)$/, (m) => `Supprimer la notification : ${m[1]}`],
    [/^See all \((\d+) countries\)$/, (m) => `Voir tout (${m[1]} pays)`],
    [/^(\d[\d.,\u00a0\u202f ]*) views · (.+)$/, (m) => `${m[1]} vues · ${m[2]}`],
    [/^Views by country: (.+)$/, (m) => `Vues par pays : ${m[1]}`],
    [/^Edit (.+)$/, (m) => `Modifier ${m[1]}`],
    [/^Delete your (.+) link\?$/, (m) => `Supprimer votre lien ${m[1]} ?`],
    [/^Delete “(.+)”\?$/, (m) => `Supprimer « ${m[1]} » ?`],
    [/^Delete (.+)$/, (m) => `Supprimer ${m[1]}`],
    [/^(.+) link deleted\.?$/, (m) => `Lien ${m[1]} supprimé.`],
    [/^(.+) updated\.?$/, (m) => `${m[1]} mis à jour.`],
    [/^Enter a valid link, like (.+)$/, (m) => `Saisissez un lien valide, comme ${m[1]}`],
    [/^That doesn't look like a (.+) link$/, (m) => `Cela ne ressemble pas à un lien ${m[1]}`],
    [
      /^Add your (.+) profile path, not just the site$/,
      (m) => `Ajoutez le chemin de votre profil ${m[1]}, pas seulement le site`,
    ],
    [
      /^Find every social account of @(.+) in one place, or scan their QR code$/,
      (m) =>
        `Retrouvez tous les comptes sociaux de @${m[1]} au même endroit ou scannez son QR code`,
    ],
    [
      /^Yes\. You can add (\d+) platforms including (.+?)\.?$/,
      (m) => `Oui. Vous pouvez ajouter ${m[1]} plateformes, dont ${m[2]}.`,
    ],
    [/^About (.+)$/, (m, dict) => `À propos de ${dict[m[1]!] ?? m[1]}`],
  ],
  es: [
    [/^Your page lives at \/(.+)$/, (m) => `Tu página está en /${m[1]}`],
    [
      /^We sent a 6-digit code to (.+)\. Enter it to activate your account\.?$/,
      (m) => `Enviamos un código de 6 dígitos a ${m[1]}. Introdúcelo para activar tu cuenta.`,
    ],
    [
      /^Enter the 6-digit code we sent to (.+?)\.?$/,
      (m) => `Introduce el código de 6 dígitos que enviamos a ${m[1]}`,
    ],
    [/^Resend code in (\d+)s$/, (m) => `Reenviar código en ${m[1]} s`],
    [/^Resend email in (\d+)s$/, (m) => `Reenviar correo en ${m[1]} s`],
    [
      /^We sent a confirmation link to (.+)$/,
      (m) => `Enviamos un enlace de confirmación a ${m[1]}`,
    ],
    [/^Confirmation email resent to (.+)$/, (m) => `Correo de confirmación reenviado a ${m[1]}`],
    [
      /^Bio must be (\d+) characters or fewer$/,
      (m) => `La bio debe tener ${m[1]} caracteres o menos`,
    ],
    [
      /^Nobody has claimed \/(.+) yet\. It could be yours\.?$/,
      (m) => `Nadie ha reclamado /${m[1]} aún. Puede ser tuyo.`,
    ],
    [
      /^Live performance for \/(.+) — your own visits excluded\.?$/,
      (m) => `Rendimiento en vivo de /${m[1]} — tus propias visitas excluidas.`,
    ],
    [
      /^Deleting your account is permanent\. Your page at \/(.+), your links, photos, and analytics will be removed for good\.?$/,
      (m) =>
        `Eliminar tu cuenta es permanente. Tu página /${m[1]}, tus enlaces, fotos y estadísticas se borrarán para siempre.`,
    ],
    [
      /^Deleting your account is permanent\. Your page at \/(.+), your links and your picture are removed for good and cannot be recovered\.?$/,
      (m) =>
        `Eliminar tu cuenta es permanente. Tu página /${m[1]}, tus enlaces y tu foto se borrarán sin posibilidad de recuperación.`,
    ],
    [
      /^This can't be undone\. Your page at \/(.+) will stop working immediately\. You may be asked to re-confirm your Google sign-in before deletion\.?$/,
      (m) =>
        `Esta acción no se puede deshacer. Tu página /${m[1]} dejará de funcionar de inmediato. Es posible que se te pida confirmar de nuevo tu inicio de sesión con Google antes de eliminarla.`,
    ],
    [
      /^This can't be undone\. Your page at \/(.+) will stop working immediately\.?$/,
      (m) =>
        `Esta acción no se puede deshacer. Tu página /${m[1]} dejará de funcionar de inmediato.`,
    ],
    [
      /^As soon as you confirm your email(?: for \/(.+?))?, we'll continue automatically to your profile\. Check your spam folder if you don't see it within a minute\.?$/,
      (m) =>
        `En cuanto confirmes tu correo${m[1] ? ` para /${m[1]}` : ""}, continuaremos automáticamente hacia tu perfil. Revisa tu carpeta de spam si no lo ves en un minuto.`,
    ],
    [
      /^(\d+)\/(\d+) — clear the field to remove your bio\.?$/,
      (m) => `${m[1]}/${m[2]} — vacía el campo para quitar tu bio.`,
    ],
    [/^Type "(.+)" to confirm$/, (m) => `Escribe "${m[1]}" para confirmar`],
    [/^Notifications \((\d+)\)$/, (m) => `Notificaciones (${m[1]})`],
    [/^Delete notification: (.+)$/, (m) => `Eliminar notificación: ${m[1]}`],
    [/^See all \((\d+) countries\)$/, (m) => `Ver todos (${m[1]} países)`],
    [/^(\d[\d.,\u00a0\u202f ]*) views · (.+)$/, (m) => `${m[1]} vistas · ${m[2]}`],
    [/^Views by country: (.+)$/, (m) => `Vistas por país: ${m[1]}`],
    [/^Edit (.+)$/, (m) => `Editar ${m[1]}`],
    [/^Delete your (.+) link\?$/, (m) => `¿Eliminar tu enlace de ${m[1]}?`],
    [/^Delete “(.+)”\?$/, (m) => `¿Eliminar «${m[1]}»?`],
    [/^Delete (.+)$/, (m) => `Eliminar ${m[1]}`],
    [/^(.+) link deleted\.?$/, (m) => `Enlace de ${m[1]} eliminado.`],
    [/^(.+) updated\.?$/, (m) => `${m[1]} actualizado.`],
    [/^Enter a valid link, like (.+)$/, (m) => `Introduce un enlace válido, como ${m[1]}`],
    [/^That doesn't look like a (.+) link$/, (m) => `Eso no parece un enlace de ${m[1]}`],
    [
      /^Add your (.+) profile path, not just the site$/,
      (m) => `Añade la ruta de tu perfil de ${m[1]}, no solo el sitio`,
    ],
    [
      /^Find every social account of @(.+) in one place, or scan their QR code$/,
      (m) =>
        `Encuentra todas las cuentas sociales de @${m[1]} en un solo lugar o escanea su código QR`,
    ],
    [
      /^Yes\. You can add (\d+) platforms including (.+?)\.?$/,
      (m) => `Sí. Puedes añadir ${m[1]} plataformas, incluyendo ${m[2]}.`,
    ],
    [/^About (.+)$/, (m, dict) => `Acerca de ${dict[m[1]!] ?? m[1]}`],
  ],
  de: [
    [/^Your page lives at \/(.+)$/, (m) => `Deine Seite ist unter /${m[1]} erreichbar`],
    [
      /^We sent a 6-digit code to (.+)\. Enter it to activate your account\.?$/,
      (m) =>
        `Wir haben einen 6-stelligen Code an ${m[1]} gesendet. Gib ihn ein, um dein Konto zu aktivieren.`,
    ],
    [
      /^Enter the 6-digit code we sent to (.+?)\.?$/,
      (m) => `Gib den 6-stelligen Code ein, den wir an ${m[1]} gesendet haben`,
    ],
    [/^Resend code in (\d+)s$/, (m) => `Code erneut senden in ${m[1]} s`],
    [/^Resend email in (\d+)s$/, (m) => `E-Mail erneut senden in ${m[1]} s`],
    [
      /^We sent a confirmation link to (.+)$/,
      (m) => `Wir haben einen Bestätigungslink an ${m[1]} gesendet`,
    ],
    [
      /^Confirmation email resent to (.+)$/,
      (m) => `Bestätigungs-E-Mail erneut an ${m[1]} gesendet`,
    ],
    [
      /^Bio must be (\d+) characters or fewer$/,
      (m) => `Die Bio darf höchstens ${m[1]} Zeichen lang sein`,
    ],
    [
      /^Nobody has claimed \/(.+) yet\. It could be yours\.?$/,
      (m) => `Niemand hat /${m[1]} bisher reserviert. Er könnte dir gehören.`,
    ],
    [
      /^Live performance for \/(.+) — your own visits excluded\.?$/,
      (m) => `Live-Zahlen für /${m[1]} — eigene Besuche ausgeschlossen.`,
    ],
    [
      /^Deleting your account is permanent\. Your page at \/(.+), your links, photos, and analytics will be removed for good\.?$/,
      (m) =>
        `Das Löschen ist endgültig. Deine Seite /${m[1]}, deine Links, Fotos und Statistiken werden dauerhaft entfernt.`,
    ],
    [
      /^Deleting your account is permanent\. Your page at \/(.+), your links and your picture are removed for good and cannot be recovered\.?$/,
      (m) =>
        `Das Löschen ist endgültig. Deine Seite /${m[1]}, deine Links und dein Bild werden unwiderruflich entfernt.`,
    ],
    [
      /^This can't be undone\. Your page at \/(.+) will stop working immediately\. You may be asked to re-confirm your Google sign-in before deletion\.?$/,
      (m) =>
        `Das lässt sich nicht rückgängig machen. Deine Seite /${m[1]} funktioniert sofort nicht mehr. Eventuell musst du deine Google-Anmeldung vor dem Löschen erneut bestätigen.`,
    ],
    [
      /^This can't be undone\. Your page at \/(.+) will stop working immediately\.?$/,
      (m) =>
        `Das lässt sich nicht rückgängig machen. Deine Seite /${m[1]} funktioniert sofort nicht mehr.`,
    ],
    [
      /^As soon as you confirm your email(?: for \/(.+?))?, we'll continue automatically to your profile\. Check your spam folder if you don't see it within a minute\.?$/,
      (m) =>
        `Sobald du deine E-Mail${m[1] ? ` für /${m[1]}` : ""} bestätigt hast, geht es automatisch zu deinem Profil weiter. Prüfe deinen Spam-Ordner, falls sie nach einer Minute nicht angekommen ist.`,
    ],
    [
      /^(\d+)\/(\d+) — clear the field to remove your bio\.?$/,
      (m) => `${m[1]}/${m[2]} — leere das Feld, um deine Bio zu entfernen.`,
    ],
    [/^Type "(.+)" to confirm$/, (m) => `Gib „${m[1]}“ zum Bestätigen ein`],
    [/^Notifications \((\d+)\)$/, (m) => `Benachrichtigungen (${m[1]})`],
    [/^Delete notification: (.+)$/, (m) => `Benachrichtigung löschen: ${m[1]}`],
    [/^See all \((\d+) countries\)$/, (m) => `Alle anzeigen (${m[1]} Länder)`],
    [/^(\d[\d.,\u00a0\u202f ]*) views · (.+)$/, (m) => `${m[1]} Aufrufe · ${m[2]}`],
    [/^Views by country: (.+)$/, (m) => `Aufrufe nach Land: ${m[1]}`],
    [/^Edit (.+)$/, (m) => `${m[1]} bearbeiten`],
    [/^Delete your (.+) link\?$/, (m) => `Deinen ${m[1]}-Link löschen?`],
    [/^Delete “(.+)”\?$/, (m) => `„${m[1]}“ löschen?`],
    [/^Delete (.+)$/, (m) => `${m[1]} löschen`],
    [/^(.+) link deleted\.?$/, (m) => `${m[1]}-Link gelöscht.`],
    [/^(.+) updated\.?$/, (m) => `${m[1]} aktualisiert.`],
    [/^Enter a valid link, like (.+)$/, (m) => `Gib einen gültigen Link ein, z. B. ${m[1]}`],
    [/^That doesn't look like a (.+) link$/, (m) => `Das sieht nicht wie ein ${m[1]}-Link aus`],
    [
      /^Add your (.+) profile path, not just the site$/,
      (m) => `Füge deinen ${m[1]}-Profilpfad hinzu, nicht nur die Website`,
    ],
    [
      /^Find every social account of @(.+) in one place, or scan their QR code$/,
      (m) => `Alle Social-Konten von @${m[1]} an einem Ort — oder einfach den QR-Code scannen`,
    ],
    [
      /^Yes\. You can add (\d+) platforms including (.+?)\.?$/,
      (m) => `Ja. Du kannst ${m[1]} Plattformen hinzufügen, darunter ${m[2]}.`,
    ],
    [/^About (.+)$/, (m, dict) => `Über ${dict[m[1]!] ?? m[1]}`],
  ],
};

// Re-export rule count for tests confirming static hoisting.
export const COMPILED_PATTERN_COUNT: Record<Exclude<Lang, "en">, number> = {
  ar: PATTERN_TABLES.ar.length,
  fr: PATTERN_TABLES.fr.length,
  es: PATTERN_TABLES.es.length,
  de: PATTERN_TABLES.de.length,
};

export function formatFromVisitorsTranslation(
  dict: Dict,
  trimmed: string,
  lang: Lang,
): string | null {
  if (!trimmed.startsWith("from ")) return null;
  const match = trimmed.match(FROM_VISITORS_RE);
  if (!match) return null;
  const rawCount = match[1]!.trim();
  const numeric = Number.parseInt(rawCount.replace(/\D+/g, ""), 10);
  if (!Number.isFinite(numeric)) return null;

  if (lang === "ar") {
    const category = ARABIC_PLURAL_RULES.select(numeric);
    const template =
      dict[ARABIC_FROM_KEY_BY_CATEGORY[category]] ?? dict["from {count} visitors (other)"];
    return template ? template.replace("{count}", rawCount) : null;
  }

  const template = numeric === 1 ? dict["from {count} visitor"] : dict["from {count} visitors"];
  return template ? template.replace("{count}", rawCount) : null;
}

export function formatUniqueVisitorsTranslation(
  dict: Dict,
  trimmed: string,
  lang: Lang,
): string | null {
  if (!trimmed.includes(" unique visitor")) return null;
  const match = trimmed.match(UNIQUE_VISITORS_RE);
  if (!match) return null;
  const rawCount = match[1]!.trim();
  const numeric = Number.parseInt(rawCount.replace(/\D+/g, ""), 10);
  if (!Number.isFinite(numeric)) return null;

  if (lang === "ar") {
    const category = ARABIC_PLURAL_RULES.select(numeric);
    const template =
      dict[ARABIC_UNIQUE_KEY_BY_CATEGORY[category]] ?? dict["{count} unique visitors (other)"];
    return template ? template.replace("{count}", rawCount) : null;
  }

  const template = numeric === 1 ? dict["{count} unique visitor"] : dict["{count} unique visitors"];
  return template ? template.replace("{count}", rawCount) : null;
}

export function translateWithPatterns(trimmed: string, lang: Lang, dict: Dict): string | null {
  if (lang === "en") return null;
  const rules = PATTERN_TABLES[lang];
  for (let i = 0; i < rules.length; i += 1) {
    const [pattern, format] = rules[i]! as [RegExp, (m: RegExpMatchArray, d: Dict) => string];
    const match = trimmed.match(pattern);
    if (match) return format(match, dict);
  }
  return null;
}

// Keep type used cleanly without lint warnings.
export type { PatternRule };

const localeCaches = new Map<Exclude<Lang, "en">, Map<string, string | null>>();

export function clearTranslationCache(lang?: Exclude<Lang, "en">): void {
  if (lang) {
    localeCaches.delete(lang);
  } else {
    localeCaches.clear();
  }
}

export function translateTrimmedCached(trimmed: string, lang: Lang, dict: Dict): string | null {
  if (lang === "en" || !trimmed) return null;
  let cache = localeCaches.get(lang);
  if (!cache) {
    cache = new Map();
    localeCaches.set(lang, cache);
  }
  if (cache.has(trimmed)) {
    return cache.get(trimmed) ?? null;
  }
  const hit =
    dict[trimmed] ??
    formatFromVisitorsTranslation(dict, trimmed, lang) ??
    formatUniqueVisitorsTranslation(dict, trimmed, lang) ??
    translateWithPatterns(trimmed, lang, dict);
  if (cache.size >= TRANSLATION_CACHE_LIMIT) {
    cache.clear();
  }
  cache.set(trimmed, hit);
  return hit;
}

export interface MutationWorkBatch<N = Node> {
  addedRoots: N[];
  textNodes: N[];
  attrElements: N[];
}

/**
 * Deduplicates a MutationObserver batch so overlapping nested subtrees and
 * repeated targets in the same React commit are visited at most once.
 */
export function collectMutationWork<N>(
  mutations: ReadonlyArray<{
    type: string;
    target: N;
    addedNodes: ArrayLike<N>;
  }>,
  isConnected: (node: N) => boolean,
  containsNode: (ancestor: N, descendant: N) => boolean,
): MutationWorkBatch<N> {
  const addedSet = new Set<N>();
  const textSet = new Set<N>();
  const attrSet = new Set<N>();

  for (let i = 0; i < mutations.length; i += 1) {
    const mutation = mutations[i]!;
    if (mutation.type === "childList") {
      const added = mutation.addedNodes;
      for (let j = 0; j < added.length; j += 1) {
        const node = added[j]!;
        if (isConnected(node)) {
          addedSet.add(node);
        }
      }
    } else if (mutation.type === "characterData") {
      if (isConnected(mutation.target)) {
        textSet.add(mutation.target);
      }
    } else if (mutation.type === "attributes") {
      if (isConnected(mutation.target)) {
        attrSet.add(mutation.target);
      }
    }
  }

  // Drop any added node that is already covered by another added ancestor in this batch.
  const addedRoots: N[] = [];
  if (addedSet.size > 0) {
    const candidates = Array.from(addedSet);
    for (let i = 0; i < candidates.length; i += 1) {
      const node = candidates[i]!;
      let covered = false;
      for (let j = 0; j < candidates.length; j += 1) {
        if (i !== j && containsNode(candidates[j]!, node)) {
          covered = true;
          break;
        }
      }
      if (!covered) addedRoots.push(node);
    }
  }

  const isCoveredByAdded = (target: N): boolean => {
    for (let i = 0; i < addedRoots.length; i += 1) {
      const root = addedRoots[i]!;
      if (root === target || containsNode(root, target)) return true;
    }
    return false;
  };

  const textNodes: N[] = [];
  for (const node of textSet) {
    if (!isCoveredByAdded(node)) textNodes.push(node);
  }

  const attrElements: N[] = [];
  for (const node of attrSet) {
    if (!isCoveredByAdded(node)) attrElements.push(node);
  }

  return { addedRoots, textNodes, attrElements };
}
