"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n/language-context";
import { isGoogleMapsUrl } from "@/lib/market-shared";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  applyThemePreference,
  getStoredThemePreference,
  type ThemePreference,
} from "@/lib/theme";

type SettingsUser = {
  fullName: string;
  email: string;
  role: "buyer" | "vendor" | "super_admin";
  authMethod: "supabase" | "otp" | "admin";
};

type StallSettings = {
  id: string;
  code: string;
  name_en: string;
  name_ar: string;
  hours_en: string;
  hours_ar: string;
  phone: string | null;
  maps_url: string | null;
  photos?: Array<{ url: string; path?: string; uploaded_at?: string }>;
  photo_consent_at?: string | null;
  hours_confirmed_at?: string | null;
  contact_verification_status?: "unsubmitted" | "pending" | "approved" | "rejected";
  contact_verification_requested_at?: string | null;
  contact_verified_at?: string | null;
};

type SettingsResponse = {
  profile?: { full_name?: string | null; locale?: "en" | "ar" };
  stall?: StallSettings | null;
  error?: string;
  message?: string;
};

const CONTACT_URL = "https://github.com/NevaMissATarget/MADA-/issues";

export function SettingsClient({ user }: { user: SettingsUser }) {
  const { lang, setLang } = useLanguage();
  const router = useRouter();
  const [displayName, setDisplayName] = useState(user.fullName);
  const [theme, setTheme] = useState<ThemePreference>("system");
  const [stall, setStall] = useState<StallSettings | null>(null);
  const [stallNameEn, setStallNameEn] = useState("");
  const [stallNameAr, setStallNameAr] = useState("");
  const [hoursEn, setHoursEn] = useState("");
  const [hoursAr, setHoursAr] = useState("");
  const [phone, setPhone] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPermission, setPhotoPermission] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [verifyingContact, setVerifyingContact] = useState(false);
  const [confirmingHours, setConfirmingHours] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingAccount, setSavingAccount] = useState(false);
  const [savingStall, setSavingStall] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [showRoleSwitchDialog, setShowRoleSwitchDialog] = useState(false);
  const [showDeleteAccountDialog, setShowDeleteAccountDialog] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const copy =
    lang === "ar"
      ? {
          title: "الإعدادات",
          intro: "إدارة حسابك وتفضيلاتك.",
          account: "الحساب",
          accountHelp: "معلومات حسابك الأساسية.",
          displayName: "الاسم المعروض",
          email: "البريد الإلكتروني",
          role: "نوع الحساب",
          switchToBuyer: "التبديل إلى مشتري",
          switchToVendor: "التبديل إلى بائع",
          switchingRole: "جارٍ تبديل نوع الحساب…",
          roleSwitchFailed: "تعذر تبديل نوع الحساب. حاول مرة أخرى.",
          switchRoleHeading: "تبديل نوع الحساب",
          switchRoleHelp: "يمكنك استخدام حسابك كمشتري أو كبائع. سيتم حفظ اختيارك ويمكنك التبديل مرة أخرى من الإعدادات.",
          switchRoleWarningTitle: "تأكيد تبديل نوع الحساب",
          switchRoleWarningBuyerToVendor: "سيتم تغيير دور حسابك إلى بائع، وستنتقل إلى لوحة البائع. قد تحتاج إلى إعداد أو ربط بساط قبل استخدام أدوات البائع.",
          switchRoleWarningVendorToBuyer: "سيتم تغيير دور حسابك إلى مشتري، وستعود إلى تجربة السوق. ستتوقف أدوات البائع عن الظهور إلى أن تبدّل دورك مرة أخرى.",
          confirmSwitchRole: "تأكيد التبديل",
          cancelSwitchRole: "إلغاء",
          deleteAccountTitle: "حذف الحساب",
          deleteAccountHelp: "سيؤدي هذا إلى حذف حسابك وملفك الشخصي نهائيًا. لا يمكن التراجع عن هذا الإجراء.",
          deleteAccountButton: "حذف حسابي",
          deleteAccountConfirmTitle: "تأكيد حذف الحساب",
          deleteAccountConfirmHelp: "سيتم حذف الحساب بشكل دائم. لن تتمكن من تسجيل الدخول به مرة أخرى.",
          deleteAccountTypeLabel: "اكتب DELETE للتأكيد",
          deleteAccountMismatch: "اكتب DELETE تمامًا للمتابعة.",
          deleteAccountWorking: "جارٍ حذف الحساب…",
          deleteAccountFailed: "تعذر حذف الحساب. إذا كنت قد حمّلت ملفات، فقد تحتاج إلى نقلها أو حذفها أولاً.",
          deleteAccountSectionHelp: "هذا الخيار متاح للحسابات المسجلة عبر Supabase.",

          buyer: "مشتري / زائر",
          vendor: "بائع",
          admin: "مدير",
          save: "حفظ التغييرات",
          saving: "جارٍ الحفظ…",
          saved: "تم حفظ الإعدادات.",
          password: "تغيير كلمة المرور",
          appearance: "المظهر",
          appearanceHelp: "اختر مظهر التطبيق على هذا الجهاز.",
          light: "فاتح",
          dark: "داكن",
          system: "حسب إعدادات الجهاز",
          language: "اللغة",
          languageHelp: "يتم حفظ اختيارك في حسابك.",
          english: "English",
          arabic: "العربية",
          vendorSettings: "إعدادات البساط",
          vendorHelp: "تعديل بيانات البساط المرتبط بحسابك.",
          stallNameEn: "اسم البساط (بالإنجليزية)",
          stallNameAr: "اسم البساط (بالعربية)",
          hoursEn: "ساعات العمل (بالإنجليزية)",
          hoursAr: "ساعات العمل (بالعربية)",
          phone: "الهاتف / واتساب للطلبات المسبقة",
          maps: "رابط موقع خرائط Google",
          mapsHint: "استخدم رابط مشاركة آمنًا من خرائط Google.",
          openMaps: "فتح خرائط Google",
          saveStall: "حفظ بيانات البساط",
          noStall: "لا يوجد بساط مرتبط بهذا الحساب حاليًا.",
          loading: "جارٍ تحميل الإعدادات…",
          signOut: "تسجيل الخروج",
          about: "حول التطبيق",
          appName: "BAHRI.AI",
          contact: "تواصل وملاحظات",
          nameRequired: "يرجى إدخال الاسم المعروض.",
          mapInvalid: "أدخل رابط مشاركة صالحًا من خرائط Google يبدأ بـ HTTPS.",
          stallSaved: "تم حفظ بيانات البساط.",
          contactStatus: "حالة التحقق من جهة الاتصال",
          contactUnsubmitted: "لم يتم إرسال طلب التحقق",
          contactPending: "بانتظار موافقة مشرف الميناء",
          contactApproved: "تم التحقق من رقم الاتصال",
          contactRejected: "تم رفض طلب التحقق. حدّث الرقم وأعد الإرسال.",
          requestContactVerification: "طلب التحقق من رقم الهاتف",
          savePhoneFirst: "احفظ رقم الهاتف قبل طلب التحقق.",
          confirmHours: "تأكيد ساعات العمل",
          hoursConfirmed: "أكدت ساعات العمل",
          saveHoursFirst: "احفظ ساعات العمل باللغتين قبل تأكيدها.",
          photosTitle: "صور البساط",
          photoPermission: "أؤكد أنني أملك هذه الصورة أو لدي إذن بنشرها.",
          choosePhoto: "اختيار صورة",
          uploadPhoto: "رفع الصورة",
          photoLimit: "يمكن إضافة خمس صور كحد أقصى. JPG أو PNG أو WebP حتى 5 ميجابايت.",
          photoUploaded: "تم رفع الصورة.",
          photoConsentRequired: "يرجى تأكيد ملكية الصورة أو الحصول على إذن قبل رفعها.",
          failed: "تعذر حفظ الإعدادات. حاول مرة أخرى.",
        }
      : {
          title: "Settings",
          intro: "Manage your account and preferences.",
          account: "Account",
          accountHelp: "Your basic account information.",
          displayName: "Display name",
          email: "Email address",
          role: "Account role",
          switchToBuyer: "Switch to buyer",
          switchToVendor: "Switch to vendor",
          switchingRole: "Switching account type…",
          roleSwitchFailed: "Could not switch account type. Please try again.",
          switchRoleHeading: "Switch account type",
          switchRoleHelp: "Use this account as a buyer or a vendor. Your choice is saved, and you can switch back here at any time.",
          switchRoleWarningTitle: "Confirm account switch",
          switchRoleWarningBuyerToVendor: "Your account role will change to Vendor and you’ll be taken to the vendor hub. You may need to set up or connect a stall before using vendor tools.",
          switchRoleWarningVendorToBuyer: "Your account role will change to Buyer and you’ll return to the market experience. Vendor tools will be unavailable until you switch back.",
          confirmSwitchRole: "Confirm switch",
          cancelSwitchRole: "Cancel",
          deleteAccountTitle: "Delete account",
          deleteAccountHelp: "This permanently deletes your account and profile. This action cannot be undone.",
          deleteAccountButton: "Delete my account",
          deleteAccountConfirmTitle: "Confirm account deletion",
          deleteAccountConfirmHelp: "Your account will be permanently deleted. You will not be able to sign in with it again.",
          deleteAccountTypeLabel: "Type DELETE to confirm",
          deleteAccountMismatch: "Type DELETE exactly to continue.",
          deleteAccountWorking: "Deleting account…",
          deleteAccountFailed: "Could not delete the account. If you uploaded files, they may need to be moved or removed first.",
          deleteAccountSectionHelp: "This option is available for accounts registered through Supabase.",

          buyer: "Buyer / Visitor",
          vendor: "Vendor",
          admin: "Admin",
          save: "Save changes",
          saving: "Saving…",
          saved: "Settings saved.",
          password: "Change password",
          appearance: "Appearance",
          appearanceHelp: "Choose how BAHRI.AI looks on this device.",
          light: "Light",
          dark: "Dark",
          system: "System",
          language: "Language",
          languageHelp: "Your choice is saved to your account.",
          english: "English",
          arabic: "العربية",
          vendorSettings: "Stall settings",
          vendorHelp: "Update the stall connected to your vendor account.",
          stallNameEn: "Stall name (English)",
          stallNameAr: "Stall name (Arabic)",
          hoursEn: "Opening hours (English)",
          hoursAr: "Opening hours (Arabic)",
          phone: "Advance-order phone / WhatsApp",
          maps: "Google Maps location link",
          mapsHint: "Use a secure Google Maps share link.",
          openMaps: "Open Google Maps",
          saveStall: "Save stall details",
          noStall: "No stall is currently assigned to this account.",
          loading: "Loading settings…",
          signOut: "Sign out",
          about: "About",
          appName: "BAHRI.AI",
          contact: "Contact & feedback",
          nameRequired: "Please enter a display name.",
          mapInvalid: "Enter a valid HTTPS Google Maps share link.",
          stallSaved: "Stall details saved.",
          contactStatus: "Contact verification status",
          contactUnsubmitted: "Verification has not been requested",
          contactPending: "Awaiting Port Supervisor approval",
          contactApproved: "Contact number verified",
          contactRejected: "Verification was rejected. Update the number and submit again.",
          requestContactVerification: "Request phone verification",
          savePhoneFirst: "Save your phone number before requesting verification.",
          confirmHours: "Confirm operating hours",
          hoursConfirmed: "Operating hours confirmed by vendor",
          saveHoursFirst: "Save both language versions of your hours before confirming them.",
          photosTitle: "Stall photographs",
          photoPermission: "I confirm that I own this photo or have permission to publish it.",
          choosePhoto: "Choose photo",
          uploadPhoto: "Upload photo",
          photoLimit: "Up to five photos. JPG, PNG or WebP, maximum 5 MB each.",
          photoUploaded: "Photo uploaded.",
          photoConsentRequired: "Confirm photo ownership or permission before uploading.",
          failed: "Could not save settings. Please try again.",
        };

  useEffect(() => {
    setTheme(getStoredThemePreference());
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/settings", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("settings_load_failed");
        return (await response.json()) as SettingsResponse;
      })
      .then((data) => {
        if (cancelled) return;
        setDisplayName(data.profile?.full_name ?? user.fullName);
        const nextStall = data.stall ?? null;
        setStall(nextStall);
        setStallNameEn(nextStall?.name_en ?? "");
        setStallNameAr(nextStall?.name_ar ?? "");
        setHoursEn(nextStall?.hours_en ?? "");
        setHoursAr(nextStall?.hours_ar ?? "");
        setPhone(nextStall?.phone ?? "");
        setMapsUrl(nextStall?.maps_url ?? "");
      })
      .catch(() => {
        if (!cancelled) {
          setNotice(copy.failed);
          setNoticeIsError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.fullName, copy.failed]);

  const roleLabel =
    user.role === "vendor"
      ? copy.vendor
      : user.role === "super_admin"
        ? copy.admin
        : copy.buyer;

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextName = displayName.trim();
    if (!nextName) {
      setNotice(copy.nameRequired);
      setNoticeIsError(true);
      return;
    }

    setSavingAccount(true);
    setNotice("");
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: nextName }),
      });
      const result = (await response.json()) as SettingsResponse;
      if (!response.ok) throw new Error(result.message ?? result.error ?? "save_failed");
      setDisplayName(result.profile?.full_name ?? nextName);
      setNotice(copy.saved);
      setNoticeIsError(false);
      window.dispatchEvent(new CustomEvent("mada:auth-changed"));
    } catch {
      setNotice(copy.failed);
      setNoticeIsError(true);
    } finally {
      setSavingAccount(false);
    }
  }

  async function saveStall(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stall) return;
    const trimmedMapsUrl = mapsUrl.trim();
    if (trimmedMapsUrl && !isGoogleMapsUrl(trimmedMapsUrl)) {
      setNotice(copy.mapInvalid);
      setNoticeIsError(true);
      return;
    }

    setSavingStall(true);
    setNotice("");
    try {
      const response = await fetch("/api/vendor/stalls", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: stall.id,
          name_en: stallNameEn.trim(),
          name_ar: stallNameAr.trim(),
          hours_en: hoursEn.trim(),
          hours_ar: hoursAr.trim(),
          phone: phone.trim() || null,
          maps_url: trimmedMapsUrl || null,
        }),
      });
      const result = (await response.json()) as {
        stall?: StallSettings;
        error?: string;
        message?: string;
      };
      if (!response.ok || !result.stall) {
        throw new Error(result.message ?? result.error ?? "stall_save_failed");
      }

      setStall(result.stall);
      setStallNameEn(result.stall.name_en);
      setStallNameAr(result.stall.name_ar);
      setHoursEn(result.stall.hours_en);
      setHoursAr(result.stall.hours_ar);
      setPhone(result.stall.phone ?? "");
      setMapsUrl(result.stall.maps_url ?? "");
      setNotice(copy.stallSaved);
      setNoticeIsError(false);
    } catch {
      setNotice(copy.failed);
      setNoticeIsError(true);
    } finally {
      setSavingStall(false);
    }
  }

  async function requestContactVerification() {
    if (!stall || verifyingContact) return;
    if (!phone.trim() || phone.trim() !== (stall.phone ?? "")) {
      setNotice(copy.savePhoneFirst);
      setNoticeIsError(true);
      return;
    }
    setVerifyingContact(true);
    setNotice("");
    try {
      const response = await fetch("/api/vendor/stalls/contact-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: stall.id }),
      });
      const result = (await response.json()) as {
        stall?: Partial<StallSettings>;
        error?: string;
        message?: string;
      };
      if (!response.ok || !result.stall) {
        throw new Error(result.message ?? result.error ?? "verification_request_failed");
      }
      setStall({ ...stall, ...result.stall });
      setNotice(copy.contactPending);
      setNoticeIsError(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : copy.failed);
      setNoticeIsError(true);
    } finally {
      setVerifyingContact(false);
    }
  }

  async function confirmOperatingHours() {
    if (!stall || confirmingHours) return;
    if (hoursEn.trim() !== stall.hours_en || hoursAr.trim() !== stall.hours_ar) {
      setNotice(copy.saveHoursFirst);
      setNoticeIsError(true);
      return;
    }
    setConfirmingHours(true);
    setNotice("");
    try {
      const response = await fetch("/api/vendor/stalls/hours-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: stall.id }),
      });
      const result = (await response.json()) as {
        stall?: Partial<StallSettings>;
        error?: string;
        message?: string;
      };
      if (!response.ok || !result.stall) {
        throw new Error(result.message ?? result.error ?? "hours_confirmation_failed");
      }
      setStall({ ...stall, ...result.stall });
      setNotice(copy.hoursConfirmed);
      setNoticeIsError(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : copy.failed);
      setNoticeIsError(true);
    } finally {
      setConfirmingHours(false);
    }
  }

  async function uploadStallPhoto() {
    if (!stall || !photoFile || uploadingPhoto) return;
    if (!photoPermission) {
      setNotice(copy.photoConsentRequired);
      setNoticeIsError(true);
      return;
    }
    setUploadingPhoto(true);
    setNotice("");
    try {
      const formData = new FormData();
      formData.set("stall_id", stall.id);
      formData.set("photo_permission_confirmed", "true");
      formData.set("photo", photoFile);
      const response = await fetch("/api/vendor/stalls/photos", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as {
        photos?: StallSettings["photos"];
        error?: string;
        message?: string;
      };
      if (!response.ok || !result.photos) {
        throw new Error(result.message ?? result.error ?? "photo_upload_failed");
      }
      setStall({ ...stall, photos: result.photos });
      setPhotoFile(null);
      setPhotoPermission(false);
      setNotice(copy.photoUploaded);
      setNoticeIsError(false);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : copy.failed);
      setNoticeIsError(true);
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function switchRole() {
    if (user.role === "super_admin" || switchingRole) return;
    const nextRole = user.role === "vendor" ? "buyer" : "vendor";
    setSwitchingRole(true);
    setNotice("");
    try {
      const response = await fetch("/api/account/switch-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      if (!response.ok) throw new Error("role_switch_failed");
      setShowRoleSwitchDialog(false);
      window.dispatchEvent(new CustomEvent("mada:auth-changed"));
      router.push(nextRole === "vendor" ? "/vendor" : "/");
      router.refresh();
    } catch {
      setNotice(copy.roleSwitchFailed);
      setNoticeIsError(true);
    } finally {
      setSwitchingRole(false);
    }
  }

  async function deleteAccount() {
    if (user.authMethod !== "supabase" || user.role === "super_admin" || deletingAccount) return;
    if (deleteConfirmation !== "DELETE") {
      setNotice(copy.deleteAccountMismatch);
      setNoticeIsError(true);
      return;
    }
    setDeletingAccount(true);
    setNotice("");
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirmation }),
      });
      const result = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.message ?? result.error ?? "account_delete_failed");
      if (isSupabaseConfigured) {
        const supabase = createClient();
        await supabase.auth.signOut({ scope: "local" });
      }
      await fetch("/api/auth/logout", { method: "POST" });
      window.dispatchEvent(new CustomEvent("mada:auth-changed"));
      router.replace("/");
      router.refresh();
    } catch {
      setNotice(copy.deleteAccountFailed);
      setNoticeIsError(true);
      setDeletingAccount(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      if (isSupabaseConfigured) {
        const supabase = createClient();
        await supabase.auth.signOut();
      }
    } catch {
      // Continue to the signed-out landing page even if a provider is offline.
    } finally {
      window.dispatchEvent(new CustomEvent("mada:auth-changed"));
      router.push("/");
      router.refresh();
    }
  }

  return (
    <section className="mx-auto min-h-[60vh] max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 border-b border-line pb-6">
        <p className="label-mono mb-2 text-gulf/60">BAHRI.AI</p>
        <h1 className="font-display text-4xl text-gulf">{copy.title}</h1>
        <p className="mt-2 text-sm text-gulf/65">{copy.intro}</p>
      </div>

      {notice && (
        <p
          role="status"
          aria-live="polite"
          className={
            "mb-5 border px-4 py-3 text-sm " +
            (noticeIsError
              ? "border-terracotta text-terracotta"
              : "border-emerald text-emerald")
          }
        >
          {notice}
        </p>
      )}

      {loading && (
        <p className="mb-5 text-sm text-gulf/60" aria-live="polite">
          {copy.loading}
        </p>
      )}

      <div className="space-y-6">
        <section className="card p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-display text-2xl text-gulf">{copy.account}</h2>
            <p className="mt-1 text-sm text-gulf/60">{copy.accountHelp}</p>
          </div>
          <form onSubmit={saveAccount} className="space-y-4">
            <div>
              <label className="label" htmlFor="settings-display-name">{copy.displayName}</label>
              <input
                id="settings-display-name"
                className="input"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={120}
                autoComplete="name"
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="settings-email">{copy.email}</label>
                <input
                  id="settings-email"
                  className="input opacity-75"
                  value={user.email || "—"}
                  readOnly
                  aria-readonly="true"
                />
              </div>
              <div>
                <label className="label" htmlFor="settings-role">{copy.role}</label>
                <div
                  id="settings-role"
                  className="input flex items-center opacity-75"
                  aria-label={copy.role}
                >
                  {roleLabel}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="btn btn-primary" disabled={savingAccount || loading}>
                {savingAccount ? copy.saving : copy.save}
              </button>
              <Link href="/reset-password" className="btn btn-ghost">
                {copy.password}
              </Link>
            </div>
          </form>

          {user.role !== "super_admin" && (
            <div className="mt-5 flex flex-col gap-4 rounded-[2px] border border-line bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-xl">
                <h3 className="text-sm font-semibold text-gulf">{copy.switchRoleHeading}</h3>
                <p className="mt-1 text-sm leading-relaxed text-gulf/65">{copy.switchRoleHelp}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRoleSwitchDialog(true)}
                disabled={switchingRole || loading}
                className="btn btn-ghost shrink-0 border-gulf text-gulf hover:border-terracotta"
              >
                {user.role === "vendor" ? copy.switchToBuyer : copy.switchToVendor}
              </button>
            </div>
          )}
        </section>

        {user.authMethod === "supabase" && user.role !== "super_admin" && (
          <section className="card border border-terracotta/40 p-5 sm:p-6">
            <div className="mb-5">
              <h2 className="font-display text-2xl text-terracotta">{copy.deleteAccountTitle}</h2>
              <p className="mt-1 text-sm text-gulf/65">{copy.deleteAccountHelp}</p>
              <p className="mt-2 text-xs text-gulf/55">{copy.deleteAccountSectionHelp}</p>
            </div>
            <button type="button" onClick={() => { setDeleteConfirmation(""); setShowDeleteAccountDialog(true); }}
              disabled={loading || deletingAccount}
              className="btn btn-ghost border-terracotta text-terracotta hover:border-terracotta">
              {copy.deleteAccountButton}
            </button>
          </section>
        )}

        <section className="card p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-display text-2xl text-gulf">{copy.appearance}</h2>
            <p className="mt-1 text-sm text-gulf/60">{copy.appearanceHelp}</p>
          </div>
          <div className="max-w-sm">
            <label className="label" htmlFor="settings-theme">{copy.appearance}</label>
            <select
              id="settings-theme"
              className="input"
              value={theme}
              onChange={(event) => {
                const next = event.target.value as ThemePreference;
                setTheme(next);
                applyThemePreference(next);
              }}
            >
              <option value="light">{copy.light}</option>
              <option value="dark">{copy.dark}</option>
              <option value="system">{copy.system}</option>
            </select>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-display text-2xl text-gulf">{copy.language}</h2>
            <p className="mt-1 text-sm text-gulf/60">{copy.languageHelp}</p>
          </div>
          <div className="max-w-sm">
            <label className="label" htmlFor="settings-language">{copy.language}</label>
            <select
              id="settings-language"
              className="input"
              value={lang}
              onChange={(event) => setLang(event.target.value as "en" | "ar")}
            >
              <option value="en">{copy.english}</option>
              <option value="ar">{copy.arabic}</option>
            </select>
          </div>
        </section>

        {user.role === "vendor" && (
          <section className="card p-5 sm:p-6">
            <div className="mb-5">
              <h2 className="font-display text-2xl text-gulf">{copy.vendorSettings}</h2>
              <p className="mt-1 text-sm text-gulf/60">{copy.vendorHelp}</p>
            </div>
            {stall ? (
              <form onSubmit={saveStall} className="space-y-4">
                <p className="label-mono text-gulf/55">{stall.code}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="settings-stall-name-en">{copy.stallNameEn}</label>
                    <input
                      id="settings-stall-name-en"
                      className="input"
                      value={stallNameEn}
                      onChange={(event) => setStallNameEn(event.target.value)}
                      maxLength={120}
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="settings-stall-name-ar">{copy.stallNameAr}</label>
                    <input
                      id="settings-stall-name-ar"
                      className="input"
                      value={stallNameAr}
                      onChange={(event) => setStallNameAr(event.target.value)}
                      maxLength={120}
                      dir="rtl"
                      required
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="settings-hours-en">{copy.hoursEn}</label>
                    <input
                      id="settings-hours-en"
                      className="input"
                      value={hoursEn}
                      onChange={(event) => setHoursEn(event.target.value)}
                      maxLength={80}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="settings-hours-ar">{copy.hoursAr}</label>
                    <input
                      id="settings-hours-ar"
                      className="input"
                      value={hoursAr}
                      onChange={(event) => setHoursAr(event.target.value)}
                      maxLength={80}
                      dir="rtl"
                    />
                  </div>
                </div>
                <div>
                  <label className="label" htmlFor="settings-stall-phone">{copy.phone}</label>
                  <input
                    id="settings-stall-phone"
                    className="input"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    maxLength={32}
                    type="tel"
                    autoComplete="tel"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="settings-maps-url">{copy.maps}</label>
                  <input
                    id="settings-maps-url"
                    className="input"
                    value={mapsUrl}
                    onChange={(event) => setMapsUrl(event.target.value)}
                    maxLength={2048}
                    type="url"
                    dir="ltr"
                    placeholder="https://maps.app.goo.gl/…"
                  />
                  <p className="mt-1 text-xs text-gulf/60">{copy.mapsHint}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <a
                      href="https://www.google.com/maps/search/?api=1&query=Al+Mirfa+Fish+Market"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost btn-sm"
                    >
                      {copy.openMaps} ↗
                    </a>
                    {mapsUrl && isGoogleMapsUrl(mapsUrl) && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-gulf underline underline-offset-4"
                      >
                        {lang === "ar" ? "عرض الموقع المحفوظ" : "View saved location"}
                      </a>
                    )}
                  </div>
                </div>
                <div className="rounded-[2px] border border-line bg-paper p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="label-mono text-gulf/60">{copy.contactStatus}</p>
                    {stall.contact_verification_status === "approved" ? (
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-[#2785D8]">
                        <span aria-hidden>✓</span>{copy.contactApproved}
                      </span>
                    ) : (
                      <span className="text-xs text-gulf/65">
                        {stall.contact_verification_status === "pending"
                          ? copy.contactPending
                          : stall.contact_verification_status === "rejected"
                            ? copy.contactRejected
                            : copy.contactUnsubmitted}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void requestContactVerification()}
                    disabled={verifyingContact || stall.contact_verification_status === "pending" || stall.contact_verification_status === "approved" || phone.trim() !== (stall.phone ?? "") || !phone.trim()}
                  >
                    {verifyingContact ? copy.saving : copy.requestContactVerification}
                  </button>
                </div>
                <div className="rounded-[2px] border border-line bg-paper p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="label-mono text-gulf/60">{copy.hoursEn} / {copy.hoursAr}</p>
                    <span className="text-xs text-gulf/65">
                      {stall.hours_confirmed_at ? copy.hoursConfirmed : copy.saveHoursFirst}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void confirmOperatingHours()}
                    disabled={confirmingHours || !stall.hours_en?.trim() || !stall.hours_ar?.trim() || hoursEn.trim() !== stall.hours_en || hoursAr.trim() !== stall.hours_ar}
                  >
                    {confirmingHours ? copy.saving : copy.confirmHours}
                  </button>
                </div>
                <div className="rounded-[2px] border border-line bg-paper p-4 space-y-3">
                  <p className="label-mono text-gulf/60">{copy.photosTitle}</p>
                  {stall.photos && stall.photos.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {stall.photos.map((photo, index) => (
                        <a key={photo.path ?? photo.url} href={photo.url} target="_blank" rel="noopener noreferrer" className="block">
                          <img src={photo.url} alt={`Stall photograph ${index + 1}`} className="h-28 w-full object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-gulf/60">{copy.photoLimit}</p>
                  <input
                    key={stall.photos?.length ?? 0}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="input"
                    onChange={(event) => setPhotoFile(event.target.files?.[0] ?? null)}
                  />
                  <label className="flex items-start gap-2 text-xs text-gulf/75">
                    <input type="checkbox" checked={photoPermission} onChange={(event) => setPhotoPermission(event.target.checked)} className="mt-0.5" />
                    <span>{copy.photoPermission}</span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void uploadStallPhoto()}
                    disabled={!photoFile || !photoPermission || uploadingPhoto || (stall.photos?.length ?? 0) >= 5}
                  >
                    {uploadingPhoto ? copy.saving : copy.uploadPhoto}
                  </button>
                </div>
                <button type="submit" className="btn btn-primary" disabled={savingStall || loading}>
                  {savingStall ? copy.saving : copy.saveStall}
                </button>
              </form>
            ) : (
              <p className="text-sm text-gulf/65">
                {loading ? copy.loading : copy.noStall}
              </p>
            )}
          </section>
        )}

        <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="font-display text-2xl text-gulf">{copy.about}</h2>
            <p className="mt-1 text-sm text-gulf/70">{copy.appName}</p>
          </div>
          <a
            href={CONTACT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium text-gulf underline underline-offset-4 hover:text-terracotta"
          >
            {copy.contact} ↗
          </a>
        </section>

        <div className="border-t border-line pt-5">
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={signingOut}
            className="btn btn-ghost border-terracotta text-terracotta hover:border-terracotta"
          >
            {signingOut ? copy.saving : copy.signOut}
          </button>
        </div>
      </div>

      {showRoleSwitchDialog && user.role !== "super_admin" && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4"
          onClick={() => {
            if (!switchingRole) setShowRoleSwitchDialog(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-switch-dialog-title"
            aria-describedby="role-switch-dialog-description"
            dir={lang === "ar" ? "rtl" : "ltr"}
            className="card w-full max-w-md border border-line p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="label-mono text-terracotta">
              {lang === "ar" ? "تنبيه · تغيير صلاحيات الحساب" : "NOTICE · ACCOUNT PERMISSIONS"}
            </p>
            <h2 id="role-switch-dialog-title" className="mt-2 font-display text-2xl text-gulf">
              {copy.switchRoleWarningTitle}
            </h2>
            <p id="role-switch-dialog-description" className="mt-3 text-sm leading-relaxed text-gulf/70">
              {user.role === "buyer"
                ? copy.switchRoleWarningBuyerToVendor
                : copy.switchRoleWarningVendorToBuyer}
            </p>
            <div className="mt-5 rounded-[2px] border border-terracotta/40 bg-terracotta/10 px-3 py-2 text-xs leading-relaxed text-gulf/75">
              {lang === "ar"
                ? "سيتم حفظ الدور الجديد على حسابك. يمكنك الرجوع وتبديله لاحقًا من الإعدادات."
                : "Your new role will be saved to your account. You can change it again later in Settings."}
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowRoleSwitchDialog(false)}
                disabled={switchingRole}
                className="btn btn-ghost"
              >
                {copy.cancelSwitchRole}
              </button>
              <button
                type="button"
                onClick={() => void switchRole()}
                disabled={switchingRole}
                className="btn btn-primary"
              >
                {switchingRole ? copy.switchingRole : copy.confirmSwitchRole}
              </button>
            </div>
          </section>
        </div>
      )}

      {showDeleteAccountDialog && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4"
          onClick={() => { if (!deletingAccount) setShowDeleteAccountDialog(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="delete-account-dialog-title"
            aria-describedby="delete-account-dialog-description" dir={lang === "ar" ? "rtl" : "ltr"}
            className="card w-full max-w-md border border-terracotta p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}>
            <p className="label-mono text-terracotta">
              {lang === "ar" ? "إجراء نهائي · حذف البيانات" : "PERMANENT ACTION · DATA DELETION"}
            </p>
            <h2 id="delete-account-dialog-title" className="mt-2 font-display text-2xl text-terracotta">
              {copy.deleteAccountConfirmTitle}
            </h2>
            <p id="delete-account-dialog-description" className="mt-3 text-sm leading-relaxed text-gulf/70">
              {copy.deleteAccountConfirmHelp}
            </p>
            <label className="label mt-5 block" htmlFor="delete-account-confirmation">{copy.deleteAccountTypeLabel}</label>
            <input id="delete-account-confirmation" className="input font-mono"
              value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)}
              autoComplete="off" spellCheck={false} dir="ltr" />
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setShowDeleteAccountDialog(false)}
                disabled={deletingAccount} className="btn btn-ghost">{copy.cancelSwitchRole}</button>
              <button type="button" onClick={() => void deleteAccount()}
                disabled={deletingAccount || deleteConfirmation !== "DELETE"}
                className="btn btn-ghost border-terracotta text-terracotta hover:border-terracotta">
                {deletingAccount ? copy.deleteAccountWorking : copy.deleteAccountButton}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
