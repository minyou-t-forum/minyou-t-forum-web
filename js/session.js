// 登入狀態：存在瀏覽器裡的登入憑證，以及「現在登入的是誰、是什麼角色」。
//
// 登入憑證是 backend 發的（不是 Google 的），存在 localStorage，所以關掉分頁、重新整理、
// 關掉瀏覽器再開，都還是登入狀態。只有按登出、太久沒用、或帳號被停用才會登出。

const STORAGE_KEY = "minyou-t-forum.session";

// 存在瀏覽器裡的內容：{ token: 登入憑證, email, name: Google 帳號上的名稱 }
let stored = readStored();

// backend 回報的帳號狀態：{ email, state, authorized, user }。還沒問過 backend 之前是 null。
let account = null;

function readStored() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return value && typeof value.token === "string" ? value : null;
  } catch {
    return null; // 沒存過、存的內容壞了、或瀏覽器不讓用 localStorage
  }
}

export function getToken() {
  return stored ? stored.token : null;
}

/** Google 帳號上的名稱，註冊表單拿來當預設的顯示名稱。 */
export function getGoogleName() {
  return stored ? stored.name || "" : "";
}

export function saveSession(next) {
  stored = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 存不進去就只留在記憶體：這次還能用，重新整理後要再登入一次。
  }
}

export function clearSession() {
  stored = null;
  account = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 同上。
  }
}

/**
 * 別的分頁登出或換了帳號時通知這個分頁。onChange 收到 "signed_out" 或 "switched"。
 *
 * 同一個網站的分頁共用 localStorage，但各自記著自己讀到的憑證與帳號。別的分頁改了
 * localStorage 時，瀏覽器會在其他分頁觸發 storage 事件（改的那個分頁自己不會收到）。
 * 不跟著更新的話，這個分頁會繼續用前一個人的身分顯示畫面、送出還沒送的內容。
 * 同一個人只是重新登入（憑證換了），只換憑證，不用通知。
 */
export function watchOtherTabs(onChange) {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return; // null：整個 localStorage 被清掉
    const previous = stored;
    stored = readStored();
    if (!stored) {
      account = null;
      if (previous) onChange("signed_out");
    } else if (!previous || stored.email !== previous.email) {
      account = null;
      onChange("switched");
    }
  });
}

export function setAccount(next) {
  account = next;
}

export function getAccount() {
  return account;
}

/** 現在登入的成員：{ id, display_name, unit_no, role }。還沒註冊就是 null。 */
export function getUser() {
  return account ? account.user : null;
}

/** 是不是版主或管理員。畫面用它決定要不要顯示按鈕；真正的把關在 backend。 */
export function isStaff() {
  const user = getUser();
  return Boolean(user) && (user.role === "moderator" || user.role === "admin");
}
