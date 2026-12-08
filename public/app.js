/* The version stamped on this module's URL by the server; framed pages carry
   it too, so a student's browser fetches a fresh copy after every deploy
   instead of the hour-old one it kept. */
const ASSET_V = (() => { try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch { return ''; } })();
const liveUrl = (path) => path + (ASSET_V ? '&v=' + encodeURIComponent(ASSET_V) : '');

const app = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

const state = {
  user: null,
  view: null,
  classes: [],
  students: [],
  assignments: [],
  settings: null,
  activeClassId: null,
  tracker: null,
  filter: 'all',
  trackerSearch: '',
  engagementItem: null,
  calendarMonth: null,
  assignmentView: 'calendar',
  assignmentMonth: null,
  assignmentClassId: null,
  checkinClassId: null,
  scheduleSkips: new Set(),
  showArchived: false,
  teachingWeeks: [],
  profile: null,
  engagement: null,
  studentData: null,
  reviewQueue: [],
  reviewIndex: 0,
  activeReview: null,
  checkinForm: null,
  homeworkForm: null,
  community: null,
  communityClassId: null,
  communityThread: null,
  courses: null,
  course: null,
  lessonId: null,
  admins: null,
  boardCategoryId: null,
  boardSort: 'new',
  plans: null,
  plan: null,
  planCourseId: null,
  planTopics: null,
  planMode: 'list',
  planBankSearch: '',
  planBankOnlyFree: true,
};

const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const svg = {
  pictures: `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7.5" height="7.5" rx="1.6" stroke="currentColor" stroke-width="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6" stroke="currentColor" stroke-width="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6" stroke="currentColor" stroke-width="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6" stroke="currentColor" stroke-width="2"/></svg>`,
  speaker: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>`,
  stop: `<svg viewBox="0 0 24 24" fill="none"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/></svg>`,
  playFill: `<svg viewBox="0 0 24 24" fill="none"><path d="M8 5.6v12.8c0 .78.85 1.26 1.52.86l10.4-6.4a1 1 0 0 0 0-1.72L9.52 4.74A1 1 0 0 0 8 5.6Z" fill="currentColor"/></svg>`,
  camera: `<svg viewBox="0 0 24 24" fill="none"><path d="M2 8.377c0-.35 0-.525.015-.673a3 3 0 0 1 2.69-2.69C4.851 5 5.035 5 5.404 5c.143 0 .214 0 .274-.004a2 2 0 0 0 1.735-1.25c.023-.056.044-.12.086-.246.042-.127.063-.19.086-.246a2 2 0 0 1 1.735-1.25C9.38 2 9.448 2 9.58 2h4.838c.133 0 .2 0 .26.004a2 2 0 0 1 1.735 1.25c.023.056.044.12.086.246.042.127.063.19.086.246a2 2 0 0 0 1.735 1.25c.06.004.131.004.273.004.37 0 .554 0 .702.015a3 3 0 0 1 2.69 2.69c.014.147.014.322.014.672V16.2c0 1.68 0 2.52-.327 3.162a3 3 0 0 1-1.311 1.311C19.72 21 18.88 21 17.2 21H6.8c-1.68 0-2.52 0-3.162-.327a3 3 0 0 1-1.311-1.311C2 18.72 2 17.88 2 16.2V8.377Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 16.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  x: `<svg viewBox="0 0 24 24" fill="none"><path d="M18 6 6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none"><path d="m12 21-.1-.15c-.695-1.042-1.042-1.563-1.5-1.94a4 4 0 0 0-1.378-.737C8.453 18 7.827 18 6.575 18H5.2c-1.12 0-1.68 0-2.108-.218a2 2 0 0 1-.874-.874C2 16.48 2 15.92 2 14.8V6.2c0-1.12 0-1.68.218-2.108a2 2 0 0 1 .874-.874C3.52 3 4.08 3 5.2 3h.4c2.24 0 3.36 0 4.216.436a4 4 0 0 1 1.748 1.748C12 6.04 12 7.16 12 9.4M12 21V9.4M12 21l.1-.15c.695-1.042 1.042-1.563 1.5-1.94a3.999 3.999 0 0 1 1.378-.737C15.547 18 16.173 18 17.425 18H18.8c1.12 0 1.68 0 2.108-.218a2 2 0 0 0 .874-.874C22 16.48 22 15.92 22 14.8V6.2c0-1.12 0-1.68-.218-2.108a2 2 0 0 0-.874-.874C20.48 3 19.92 3 18.8 3h-.4c-2.24 0-3.36 0-4.216.436a4 4 0 0 0-1.748 1.748C12 6.04 12 7.16 12 9.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  talk: `<svg viewBox="0 0 24 24" fill="none"><path d="M21 11.5a8.5 8.5 0 0 1-11.555 7.934c-.174-.066-.26-.1-.33-.116a.901.901 0 0 0-.186-.024 2.314 2.314 0 0 0-.303.021l-5.12.53c-.49.05-.733.075-.877-.013a.5.5 0 0 1-.234-.35c-.026-.166.09-.382.324-.814l1.636-3.027c.134-.25.202-.374.232-.494a.899.899 0 0 0 .028-.326c-.01-.123-.064-.283-.172-.604A8.5 8.5 0 1 1 21 11.5Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none"><path d="M22 21v-2a4.002 4.002 0 0 0-3-3.874M15.5 3.291a4.001 4.001 0 0 1 0 7.418M17 21c0-1.864 0-2.796-.305-3.53a4 4 0 0 0-2.164-2.165C13.796 15 12.864 15 11 15H8c-1.864 0-2.796 0-3.53.305a4 4 0 0 0-2.166 2.164C2 18.204 2 19.136 2 21M13.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" fill="none"><path d="M8.4 3H4.6c-.56 0-.84 0-1.054.109a1 1 0 0 0-.437.437C3 3.76 3 4.04 3 4.6v3.8c0 .56 0 .84.109 1.054a1 1 0 0 0 .437.437C3.76 10 4.04 10 4.6 10h3.8c.56 0 .84 0 1.054-.109a1 1 0 0 0 .437-.437C10 9.24 10 8.96 10 8.4V4.6c0-.56 0-.84-.109-1.054a1 1 0 0 0-.437-.437C9.24 3 8.96 3 8.4 3Zm11 0h-3.8c-.56 0-.84 0-1.054.109a1 1 0 0 0-.437.437C14 3.76 14 4.04 14 4.6v3.8c0 .56 0 .84.109 1.054a1 1 0 0 0 .437.437C14.76 10 15.04 10 15.6 10h3.8c.56 0 .84 0 1.054-.109a1 1 0 0 0 .437-.437C21 9.24 21 8.96 21 8.4V4.6c0-.56 0-.84-.109-1.054a1 1 0 0 0-.437-.437C20.24 3 19.96 3 19.4 3Zm0 11h-3.8c-.56 0-.84 0-1.054.109a1 1 0 0 0-.437.437C14 14.76 14 15.04 14 15.6v3.8c0 .56 0 .84.109 1.054a1 1 0 0 0 .437.437C14.76 21 15.04 21 15.6 21h3.8c.56 0 .84 0 1.054-.109a1 1 0 0 0 .437-.437C21 20.24 21 19.96 21 19.4v-3.8c0-.56 0-.84-.109-1.054a1 1 0 0 0-.437-.437C20.24 14 19.96 14 19.4 14Zm-11 0H4.6c-.56 0-.84 0-1.054.109a1 1 0 0 0-.437.437C3 14.76 3 15.04 3 15.6v3.8c0 .56 0 .84.109 1.054a1 1 0 0 0 .437.437C3.76 21 4.04 21 4.6 21h3.8c.56 0 .84 0 1.054-.109a1 1 0 0 0 .437-.437C10 20.24 10 19.96 10 19.4v-3.8c0-.56 0-.84-.109-1.054a1 1 0 0 0-.437-.437C9.24 14 8.96 14 8.4 14Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" fill="none"><path d="m2 7 8.165 5.715c.661.463.992.695 1.351.784a2 2 0 0 0 .968 0c.36-.09.69-.32 1.351-.784L22 7M6.8 20h10.4c1.68 0 2.52 0 3.162-.327a3 3 0 0 0 1.311-1.311C22 17.72 22 16.88 22 15.2V8.8c0-1.68 0-2.52-.327-3.162a3 3 0 0 0-1.311-1.311C19.72 4 18.88 4 17.2 4H6.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C2 6.28 2 7.12 2 8.8v6.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C4.28 20 5.12 20 6.8 20Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" fill="none"><path d="M4.5 22v-5m0-10V2M2 4.5h5m-5 15h5M13 3l-1.734 4.509c-.282.733-.423 1.1-.643 1.408a3 3 0 0 1-.706.707c-.308.219-.675.36-1.408.642L4 12l4.509 1.734c.733.282 1.1.423 1.408.643.273.194.512.433.707.706.219.308.36.675.642 1.408L13 21l1.734-4.509c.282-.733.423-1.1.643-1.408.194-.273.433-.512.706-.707.308-.219.675-.36 1.408-.642L22 12l-4.509-1.734c-.733-.282-1.1-.423-1.408-.642a3 3 0 0 1-.706-.707c-.22-.308-.36-.675-.643-1.408L13 3Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  dots: `<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="12" height="12" rx="2" stroke="currentColor" stroke-width="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" fill="none"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="2"/></svg>`,
  eyeOff: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 3l18 18M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-1.2M6.7 6.8C4 8.3 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.7-1.3M9.9 5.2A9.6 9.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.4 3.3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  arrowUp: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 19V5m0 0-6 6m6-6 6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  arrowDown: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14m0 0 6-6m-6 6-6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pencil: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 20h4L20 8a2.8 2.8 0 0 0-4-4L4 16v4Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 7h16M10 7V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2m-8 0 1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  smiley: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="9" cy="10" r="1.1" fill="currentColor"/><circle cx="15" cy="10" r="1.1" fill="currentColor"/></svg>`,
  paperclip: `<svg viewBox="0 0 24 24" fill="none"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none"><path d="m5 13 4 4L19 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chevronDown: `<svg viewBox="0 0 24 24" fill="none"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none"><path d="m8 16 4-4m0 0 4 4m-4-4v9m8-4.257A5.5 5.5 0 0 0 16.5 7a.62.62 0 0 1-.534-.302 7.5 7.5 0 1 0-11.78 9.096" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none"><path d="M15.05 9H5.5a2.5 2.5 0 0 1 0-5h9.55m-6.1 16h9.55a2.5 2.5 0 0 0 0-5H8.95M3 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0Zm18-11a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  logout: `<svg viewBox="0 0 24 24" fill="none"><path d="m16 17 5-5m0 0-5-5m5 5H9m0-9H7.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C3 5.28 3 6.12 3 7.8v8.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C5.28 21 6.12 21 7.8 21H9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none"><path d="M21 10H3m13-8v4M8 2v4m-.2 16h8.4c1.68 0 2.52 0 3.162-.327a3 3 0 0 0 1.311-1.311C21 19.72 21 18.88 21 17.2V8.8c0-1.68 0-2.52-.327-3.162a3 3 0 0 0-1.311-1.311C18.72 4 17.88 4 16.2 4H7.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C3 6.28 3 7.12 3 8.8v8.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C5.28 22 6.12 22 7.8 22Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none"><path d="M17 10V8A5 5 0 0 0 7 8v2m5 4.5v2M8.8 21h6.4c1.68 0 2.52 0 3.162-.327a3 3 0 0 0 1.311-1.311C20 18.72 20 17.88 20 16.2v-1.4c0-1.68 0-2.52-.327-3.162a3 3 0 0 0-1.311-1.311C17.72 10 16.88 10 15.2 10H8.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C4 12.28 4 13.12 4 14.8v1.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C6.28 21 7.12 21 8.8 21Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none"><path d="M20 6 9 17l-5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  edit: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 20h9M3 20h1.675c.489 0 .733 0 .964-.055.204-.05.399-.13.578-.24.201-.123.374-.296.72-.642L19.5 6.5a2.121 2.121 0 0 0-3-3L3.937 16.063c-.346.346-.519.519-.642.72a2 2 0 0 0-.24.578c-.055.23-.055.475-.055.965V20Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" fill="none"><path d="M19 10v1a7 7 0 0 1-14 0v-1m7 8v4m0-4a4 4 0 0 1-4-4V6a4 4 0 1 1 8 0v8a4 4 0 0 1-4 4Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  stop: `<svg viewBox="0 0 24 24" fill="none"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>`,
  note: `<svg viewBox="0 0 24 24" fill="none"><path d="M8 7h8M8 11h8M8 15h4m-4 6h8.2c1.68 0 2.52 0 3.162-.327a3 3 0 0 0 1.311-1.311C21 18.72 21 17.88 21 16.2V7.8c0-1.68 0-2.52-.327-3.162a3 3 0 0 0-1.311-1.311C18.72 3 17.88 3 16.2 3H7.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C3 5.28 3 6.12 3 7.8v8.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C5.28 21 6.12 21 7.8 21Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  video: `<svg viewBox="0 0 24 24" fill="none"><path d="m17 9.5 3.223-2.148c.402-.268.603-.402.769-.395a.5.5 0 0 1 .372.195c.103.13.103.372.103.856v7.984c0 .484 0 .726-.103.856a.5.5 0 0 1-.372.195c-.166.007-.367-.127-.769-.395L17 14.5m-11.8 4h7.6c1.12 0 1.68 0 2.108-.218a2 2 0 0 0 .874-.874C16 16.98 16 16.42 16 15.3V8.7c0-1.12 0-1.68-.218-2.108a2 2 0 0 0-.874-.874C14.48 5.5 13.92 5.5 12.8 5.5H5.2c-1.12 0-1.68 0-2.108.218a2 2 0 0 0-.874.874C2 7.02 2 7.58 2 8.7v6.6c0 1.12 0 1.68.218 2.108a2 2 0 0 0 .874.874c.428.218.988.218 2.108.218Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  library: `<svg viewBox="0 0 24 24" fill="none"><path d="M22 19V8.2c0-1.12 0-1.68-.218-2.108a2 2 0 0 0-.874-.874C20.48 5 19.92 5 18.8 5h-4.024c-.489 0-.733 0-.963-.055a2 2 0 0 1-.578-.24c-.201-.123-.374-.296-.72-.642l-.03-.03c-.346-.346-.519-.519-.72-.642a2 2 0 0 0-.579-.24C10.957 3.15 10.713 3.15 10.224 3.15H5.2c-1.12 0-1.68 0-2.108.218a2 2 0 0 0-.874.874C2 4.67 2 5.23 2 6.35V19m20 0a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2m20 0-2.5-6.5M2 19l2.5-6.5m3 0h9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  board: `<svg viewBox="0 0 24 24" fill="none"><path d="M7 9h6m-6 4h9m-9.2 7 2.494 2.494c.253.253.38.38.524.427a.7.7 0 0 0 .432 0c.145-.047.271-.174.524-.427L13 20h2.2c1.68 0 2.52 0 3.162-.327a3 3 0 0 0 1.311-1.311C20 17.72 20 16.88 20 15.2V6.8c0-1.68 0-2.52-.327-3.162a3 3 0 0 0-1.311-1.311C17.72 2 16.88 2 15.2 2H6.8c-1.68 0-2.52 0-3.162.327a3 3 0 0 0-1.311 1.311C2 4.28 2 5.12 2 6.8v8.4c0 1.68 0 2.52.327 3.162a3 3 0 0 0 1.311 1.311C4.28 20 5.12 20 6.8 20Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  link: `<svg viewBox="0 0 24 24" fill="none"><path d="M14 7h1.5a4.5 4.5 0 1 1 0 9H14m-4 0H8.5a4.5 4.5 0 1 1 0-9H10m-1.5 4.5h7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 15v7m-2.879-8.879 1.293-1.293c.2-.2.3-.3.363-.418a1 1 0 0 0 .107-.34c.014-.132-.006-.27-.045-.548l-.34-2.377c-.05-.354-.076-.53-.043-.702a1 1 0 0 1 .155-.375c.098-.145.245-.254.539-.474l2.35-1.762c.35-.263.526-.394.62-.567a1 1 0 0 0 .116-.549c-.016-.196-.12-.39-.33-.777l-.128-.236c-.192-.354-.288-.53-.433-.64a1 1 0 0 0-.457-.187c-.18-.026-.37.02-.752.114L6.4 3.86c-.53.13-.795.195-.96.348a1 1 0 0 0-.31.63c-.02.223.096.469.328.96l.101.215c.18.38.27.571.41.7a1 1 0 0 0 .43.234c.184.045.392.02.807-.03l2.31-.28c.29-.036.436-.054.572-.032a1 1 0 0 1 .38.15c.116.076.213.19.407.417l1.192 1.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  /* The like. Outline until it is pressed, when CSS fills it — one shape doing
     both states keeps the button from changing size as it is clicked. */
  heart: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 7.694c-1.4-1.6-3.2-2.2-4.9-1.7-2.4.7-3.6 3.3-2.8 5.7.9 2.9 4.4 5.6 7.7 7.6 3.3-2 6.8-4.7 7.7-7.6.8-2.4-.4-5-2.8-5.7-1.7-.5-3.5.1-4.9 1.7Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  comment: `<svg viewBox="0 0 24 24" fill="none"><path d="M8 10.5h8M8 14h5m-6.2 6L9.3 22.5c.25.25.38.38.52.43a.7.7 0 0 0 .43 0c.15-.05.27-.18.52-.43L13 20h2.2c1.68 0 2.52 0 3.16-.33a3 3 0 0 0 1.31-1.31C20 17.72 20 16.88 20 15.2V6.8c0-1.68 0-2.52-.33-3.16a3 3 0 0 0-1.31-1.31C17.72 2 16.88 2 15.2 2H6.8c-1.68 0-2.52 0-3.16.33a3 3 0 0 0-1.31 1.31C2 4.28 2 5.12 2 6.8v8.4c0 1.68 0 2.52.33 3.16a3 3 0 0 0 1.31 1.31C4.28 20 5.12 20 6.8 20Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chevronLeft: `<svg viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  cap: `<svg viewBox="0 0 24 24" fill="none"><path d="M2.5 8.5 12 4l9.5 4.5L12 13 2.5 8.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6.5 10.7v4.6c0 .6.3 1.1.8 1.4 1.2.7 2.9 1.3 4.7 1.3s3.5-.6 4.7-1.3c.5-.3.8-.8.8-1.4v-4.6M21 9v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  cloudUp: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 16V9m0 0-3 3m3-3 3 3M6.5 19a4.5 4.5 0 0 1-.42-8.98 6 6 0 0 1 11.65-1.9A4.75 4.75 0 0 1 17.5 19H6.5Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none"><path d="M15 5V4.2c0-.84 0-1.26-.16-1.58a1.5 1.5 0 0 0-.66-.66C13.86 1.8 13.44 1.8 12.6 1.8h-1.2c-.84 0-1.26 0-1.58.16a1.5 1.5 0 0 0-.66.66C9 2.94 9 3.36 9 4.2V5m2 5.5v5m2-5v5M3.5 5h17m-1.7 0v11.4c0 1.26 0 1.89-.25 2.37a2.25 2.25 0 0 1-.98.98c-.48.25-1.11.25-2.37.25H8.8c-1.26 0-1.89 0-2.37-.25a2.25 2.25 0 0 1-.98-.98c-.25-.48-.25-1.11-.25-2.37V5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  tick: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M8 12.2l2.6 2.6L16 9.4" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  smile: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.3" stroke="currentColor" stroke-width="2"/><path d="M8.4 14.2a4.4 4.4 0 0 0 7.2 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="9" cy="10" r="1.15" fill="currentColor"/><circle cx="15" cy="10" r="1.15" fill="currentColor"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="2"/><path d="M10 8.6v6.8l5.5-3.4L10 8.6Z" fill="currentColor"/></svg>`,
  camera2: `<svg viewBox="0 0 24 24" fill="none"><path d="M3 9.5A2.5 2.5 0 0 1 5.5 7h1.2c.5 0 .95-.28 1.17-.72l.66-1.31A1.5 1.5 0 0 1 9.87 4h4.26c.57 0 1.09.32 1.34.83l.66 1.31c.22.44.68.86 1.17.86h1.2A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5v-7Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" stroke="currentColor" stroke-width="2"/></svg>`,
};

/* ------------------------------------------------------------------
   Voice: recording, dictation and voice notes.

   One recorder drives both features. Dictation sends the audio to the server,
   which transcribes and cleans it and returns text — the same pipeline as the
   VoiceKey keyboard, so both tools produce the same voice. A voice note keeps
   the audio itself and attaches it to the returned feedback.
   ------------------------------------------------------------------ */

/** Formats a duration the way a voice message does: 0:07, 1:24. */
function fmtDuration(seconds) {
  const total = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** The best container this browser will actually produce. Safari only does mp4. */
function preferredAudioType() {
  if (typeof MediaRecorder === 'undefined') return '';
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
    .find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function voiceSupported() {
  return Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';
}

/**
 * A single active recording. Only one runs at a time so two microphones can never
 * compete, and the track is always stopped so the browser's recording indicator
 * goes away even when something throws.
 */
let activeRecorder = null;

async function startRecording({ onTick, onLevel } = {}) {
  if (!voiceSupported()) throw new Error('This browser cannot record audio. Try Chrome, Edge or Safari.');
  if (activeRecorder) await activeRecorder.stop().catch(() => {});

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (error) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      throw new Error('Microphone access was blocked. Allow it for this site in your browser settings, then try again.');
    }
    if (error.name === 'NotFoundError') throw new Error('No microphone was found.');
    throw new Error('The microphone could not be started.');
  }

  const mimeType = preferredAudioType();
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks = [];
  const startedAt = Date.now();
  recorder.addEventListener('dataavailable', (event) => { if (event.data?.size) chunks.push(event.data); });

  // Live level meter, so it is obvious the microphone is actually hearing something.
  let audioContext = null, levelTimer = null;
  if (onLevel && typeof AudioContext !== 'undefined') {
    try {
      audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      audioContext.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      levelTimer = setInterval(() => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const value of data) peak = Math.max(peak, Math.abs(value - 128));
        onLevel(Math.min(1, peak / 60));
      }, 100);
    } catch { audioContext = null; }
  }

  const tickTimer = onTick ? setInterval(() => onTick((Date.now() - startedAt) / 1000), 250) : null;
  const cleanUp = () => {
    clearInterval(tickTimer); clearInterval(levelTimer);
    stream.getTracks().forEach((track) => track.stop());
    audioContext?.close().catch(() => {});
    if (activeRecorder?.handle === recorder) activeRecorder = null;
  };

  recorder.start();

  const handle = {
    handle: recorder,
    get seconds() { return (Date.now() - startedAt) / 1000; },
    cancel() { try { recorder.stop(); } catch {} cleanUp(); },
    stop() {
      return new Promise((resolve, reject) => {
        recorder.addEventListener('error', (event) => { cleanUp(); reject(event.error || new Error('Recording failed.')); }, { once: true });
        recorder.addEventListener('stop', () => {
          const seconds = (Date.now() - startedAt) / 1000;
          cleanUp();
          const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' });
          if (!blob.size) return reject(new Error('Nothing was recorded.'));
          resolve({ blob, seconds });
        }, { once: true });
        try { recorder.stop(); } catch (error) { cleanUp(); reject(error); }
      });
    },
  };
  activeRecorder = handle;
  return handle;
}

function audioFileName(blob) {
  const base = String(blob.type).split(';')[0];
  return `recording${{ 'audio/webm': '.webm', 'audio/mp4': '.mp4', 'audio/ogg': '.ogg', 'audio/mpeg': '.mp3', 'audio/wav': '.wav' }[base] || '.webm'}`;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
}

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

const FALLBACK_TIMEZONE = 'Europe/Dublin';

/* Deadlines belong to the class, not to whoever happens to be looking at them.
   Everything is formatted in the class timezone so a teacher marking work abroad
   sees the same closing time as the students it applies to. */
function classTimezone() {
  return state.tracker?.class?.timezone || state.studentData?.class?.timezone || FALLBACK_TIMEZONE;
}

function timezoneOffsetMinutes(date, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date).map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour) % 24, Number(parts.minute), Number(parts.second));
  return (asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000;
}

/** ISO instant to the "YYYY-MM-DDTHH:mm" a datetime-local input expects, read in the class timezone. */
function toZonedInput(value, timeZone = classTimezone()) {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(date.getTime() + timezoneOffsetMinutes(date, timeZone) * 60000).toISOString().slice(0, 16);
}

/** The reverse: a wall-clock value typed into a datetime-local input, read in the class timezone. */
function fromZonedInput(text, timeZone = classTimezone()) {
  const naive = new Date(`${text}:00Z`).getTime();
  if (!Number.isFinite(naive)) return new Date().toISOString();
  let instant = naive - timezoneOffsetMinutes(new Date(naive), timeZone) * 60000;
  instant = naive - timezoneOffsetMinutes(new Date(instant), timeZone) * 60000;
  return new Date(instant).toISOString();
}

/* Intl refuses to mix the dateStyle/timeStyle shorthands with individual
   components, so the weekday variant spells every field out. */
function fmtDate(value, options = {}) {
  if (!value) return '—';
  const timeZone = options.timeZone || classTimezone();
  if (options.timeOnly) {
    return new Intl.DateTimeFormat('en-IE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(value));
  }
  const format = options.weekday
    ? {
        weekday: 'short', day: 'numeric', month: 'short',
        ...(options.dateStyle === 'short' ? {} : { year: 'numeric' }),
        ...(options.time ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : {}),
      }
    : {
        dateStyle: options.dateStyle || 'medium',
        ...(options.time ? { timeStyle: 'short' } : {}),
      };
  // en-IE puts a comma after the weekday, which reads badly next to the one
  // before the time: "Sun, 19 Jul, 20:00" becomes "Sun 19 Jul, 20:00".
  return new Intl.DateTimeFormat('en-IE', { ...format, timeZone }).format(new Date(value)).replace(/^(\p{L}{2,4}),\s/u, '$1 ');
}

/* week_start is a calendar day ("2026-07-20"). Older records may still arrive as
   a full timestamp, so take the date part either way and read it as UTC noon,
   which keeps the day stable in every timezone. */
function fmtWeek(value) {
  if (!value) return '';
  const day = String(value).slice(0, 10);
  const date = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
}

function timezoneAbbreviation(timeZone = classTimezone()) {
  const parts = new Intl.DateTimeFormat('en-IE', { timeZone, timeZoneName: 'short' }).formatToParts(new Date());
  return parts.find((part) => part.type === 'timeZoneName')?.value || '';
}

function classLabel(row) {
  if (!row) return '';
  return row.label || `${row.programme_name} | ${DAY_NAMES[Number(row.day_of_week)]} | ${String(row.start_time).slice(0, 5)}`;
}

function showToast(message, type = '', undo = null) {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  // An action gets longer on screen, because it is no use if it vanishes first.
  if (undo) {
    const button = document.createElement('button');
    button.className = 'toast-action';
    button.textContent = undo.label;
    button.addEventListener('click', () => { toast.remove(); undo.action(); });
    toast.append(button);
  }
  toastRoot.append(toast);
  setTimeout(() => toast.remove(), undo ? 7000 : 3200);
}

const wantsStillness = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Handing work in should feel like something. Drawn here rather than pulled from
   a library because the content security policy blocks outside hosts, and a
   celebration that depends on the network is one that fails when the wifi does. */
function celebrate({ big = false } = {}) {
  if (wantsStillness()) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);

  const context = canvas.getContext('2d');
  const density = Math.min(window.devicePixelRatio || 1, 2);
  const fit = () => {
    canvas.width = window.innerWidth * density;
    canvas.height = window.innerHeight * density;
    context.setTransform(density, 0, 0, density, 0, 0);
  };
  fit();
  window.addEventListener('resize', fit);

  const COLOURS = ['#50AF37', '#17b26a', '#067647', '#f79009', '#dcfae6', '#ffffff'];
  const pieces = [];
  const burst = (x, y, count, power) => {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.45 + Math.random() * 0.85);
      pieces.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - power * 0.55,
        width: 5 + Math.random() * 6,
        height: 8 + Math.random() * 7,
        colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.32,
        life: 1,
        fade: 0.006 + Math.random() * 0.006,
      });
    }
  };

  const width = window.innerWidth;
  const height = window.innerHeight;
  const scale = big ? 1.5 : 1;
  burst(width * 0.5, height * 0.42, Math.round(70 * scale), 11);
  setTimeout(() => burst(width * 0.14, height * 0.72, Math.round(45 * scale), 13), 130);
  setTimeout(() => burst(width * 0.86, height * 0.72, Math.round(45 * scale), 13), 220);
  if (big) setTimeout(() => burst(width * 0.5, height * 0.3, 60, 12), 380);

  let frame;
  const tick = () => {
    context.clearRect(0, 0, width, height);
    for (let index = pieces.length - 1; index >= 0; index -= 1) {
      const piece = pieces[index];
      piece.vy += 0.24;          // gravity
      piece.vx *= 0.99;          // air
      piece.vy *= 0.99;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.rotation += piece.spin;
      piece.life -= piece.fade;
      if (piece.life <= 0 || piece.y > height + 60) { pieces.splice(index, 1); continue; }
      context.save();
      context.globalAlpha = Math.max(0, Math.min(1, piece.life));
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.fillStyle = piece.colour;
      context.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
      context.restore();
    }
    if (pieces.length) { frame = requestAnimationFrame(tick); return; }
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', fit);
    canvas.remove();
  };
  frame = requestAnimationFrame(tick);
}

async function api(url, options = {}) {
  const config = { credentials: 'same-origin', ...options, headers: { ...(options.headers || {}) } };
  if (config.body && !(config.body instanceof FormData) && typeof config.body !== 'string') {
    config.headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(config.body);
  }
  const response = await fetch(url, config);
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    /* The server refuses everything until a student has added a photograph.
       Wherever that is hit, the answer is the same: take them to the step that
       clears it rather than showing whichever screen half-loaded. */
    if (response.status === 428 && data.code === 'avatar_required') {
      if (state.user) { state.user.mustSetAvatar = true; state.user.hasAvatar = false; }
      renderAuth('avatar');
    }
    const error = new Error(data.error || 'Something went wrong.');
    error.status = response.status;
    throw error;
  }
  return data;
}

/* The logo already carries the Gaeilgeoir Guides wordmark, so the lockup pairs it
   with the product name rather than repeating the company name in text.
   On the dark sign-in panel it sits on a white chip, because the artwork has a
   navy and green palette that disappears against the green ground. */
const LOGO_SRC = window.__GG_LOGO__ || '/logo.webp';

function brandLockup(large = false, onDark = false) {
  return `<div class="brand-lockup ${large ? 'large' : ''} ${onDark ? 'on-dark' : ''}">
    <img class="brand-logo" src="${LOGO_SRC}" alt="Gaeilgeoir Guides">
    <span class="brand-sub">Class<br>Portal</span>
  </div>`;
}

/* `bare` is for a dialog that supplies its own header — the post composer puts
   the author and the category up there, and a second title bar above that would
   be one row of chrome doing nothing. */
function modal({ title, subtitle = '', body, footer = '', wide = false, bare = false, onOpen }) {
  modalRoot.innerHTML = `
    <div class="overlay open" data-close-modal></div>
    <section class="modal open ${wide ? 'wide' : ''} ${bare ? 'bare' : ''}" role="dialog" aria-modal="true">
      ${bare ? '' : `<header class="modal-head"><div><h2>${escapeHtml(title)}</h2>${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}</div><button class="close" aria-label="Close" data-close-modal>${svg.x}</button></header>`}
      <div class="modal-body">${body}</div>
      ${footer ? `<footer class="modal-footer">${footer}</footer>` : ''}
    </section>`;
  modalRoot.querySelectorAll('[data-close-modal]').forEach((element) => element.addEventListener('click', closeModal));
  onOpen?.(modalRoot.querySelector('.modal'));
}


/* The browser's own confirm() is blocked inside sandboxed iframes — the call just
   returns false and the action silently does nothing, with no error to explain
   it. This asks in the page instead, so a confirmation always appears and always
   looks like the rest of the application. It sits in its own layer above
   whatever is already open, so a half-written note or draft survives the answer. */
function askConfirm({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const layer = document.createElement('div');
    layer.className = 'confirm-layer';
    layer.innerHTML = `
      <div class="overlay open" data-confirm-cancel></div>
      <section class="modal open confirm-modal" role="alertdialog" aria-modal="true">
        <header class="modal-head"><div><h2>${escapeHtml(title)}</h2></div></header>
        <div class="modal-body"><p class="confirm-message">${escapeHtml(message)}</p></div>
        <footer class="modal-footer">
          <button class="btn" data-confirm-cancel>${escapeHtml(cancelLabel)}</button>
          <button class="btn ${danger ? 'danger' : 'primary'}" data-confirm-ok>${escapeHtml(confirmLabel)}</button>
        </footer>
      </section>`;
    const settle = (answer) => {
      document.removeEventListener('keydown', onKey, true);
      layer.remove();
      resolve(answer);
    };
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      settle(false);
    };
    document.addEventListener('keydown', onKey, true);
    layer.querySelectorAll('[data-confirm-cancel]').forEach((element) => element.addEventListener('click', () => settle(false)));
    layer.querySelector('[data-confirm-ok]').addEventListener('click', () => settle(true));
    document.body.append(layer);
    layer.querySelector('[data-confirm-ok]').focus();
  });
}

function closeModal() {
  modalRoot.innerHTML = '';
  state.checkinForm = null;
  state.homeworkForm = null;
}

/* A drawer without a footer is a drawer whose actions sit inline in the body,
   which is how the board reads. Defaulting to an empty string keeps that case
   from printing the word "undefined" along the bottom edge. */
function openDrawer({ title, subtitle, body, footer = '', onOpen }) {
  modalRoot.innerHTML = `
    <div class="overlay open" data-close-drawer></div>
    <aside class="drawer open">
      <header class="drawer-head"><div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(subtitle)}</p></div><button class="close" aria-label="Close" data-close-drawer>${svg.x}</button></header>
      <div class="drawer-body">${body}</div>
      ${footer ? `<footer class="drawer-footer">${footer}</footer>` : ''}
    </aside>`;
  modalRoot.querySelectorAll('[data-close-drawer]').forEach((element) => element.addEventListener('click', closeModal));
  onOpen?.(modalRoot.querySelector('.drawer'));
}

/* One status tile: a fixed 32px icon over a single line of label text.
   The two sit in fixed grid rows so every tile in a row shares a baseline no
   matter how long the label is. `hint` becomes the hover tooltip. */
function statusIcon({ tone, icon, label, hint, unread = false }) {
  const title = hint || label;
  const badge = unread ? '<span class="unread-badge" aria-label="1 new">1</span>' : '';
  return `<span class="status-icon ${tone}">${svg[icon] || ''}${badge}</span><span class="status-label" title="${escapeHtml(title)}">${escapeHtml(label)}</span>`;
}

/* A dictate button that sits above a textarea. `mode` is 'light' for the Irish
   corrections box, where the cleanup model must not touch the Irish being taught. */
/* Dictation is a teacher tool and must never appear on a student screen. The
   gate lives here rather than at each call site so that adding a dictate button
   to something a student can see is not possible by accident: the button simply
   does not render for them. Students are never shown anything — a control, a
   label, a field in an API response — implying their feedback was drafted by a
   model. */
function dictateButton(targetId, mode = 'full') {
  if (state.user?.role !== 'admin') return '';
  if (!voiceSupported()) return '';
  return `<button type="button" class="dictate-btn" data-dictate-for="${targetId}" data-dictate-mode="${mode}" title="Dictate this${mode === 'light' ? '. Irish wording is left exactly as you say it.' : ''}">
    ${svg.mic}<span class="dictate-label">Dictate</span><span class="dictate-timer"></span>
  </button>`;
}

/** Wires every dictate button currently on screen. Safe to call after any render. */
function bindDictation(root = document) {
  root.querySelectorAll('[data-dictate-for]').forEach((button) => {
    if (button.dataset.bound) return;
    button.dataset.bound = '1';
    button.addEventListener('click', () => toggleDictation(button));
  });
}

async function toggleDictation(button) {
  const target = document.getElementById(button.dataset.dictateFor);
  if (!target) return;
  const label = button.querySelector('.dictate-label');
  const timer = button.querySelector('.dictate-timer');

  if (button.dataset.state === 'recording') {
    const recorder = button.__recorder;
    button.dataset.state = 'working';
    button.classList.remove('is-recording');
    button.classList.add('is-working');
    label.textContent = 'Transcribing';
    timer.textContent = '';
    try {
      const { blob, seconds } = await recorder.stop();
      if (seconds < 0.6) throw new Error('That recording was too short.');
      const form = new FormData();
      form.append('audio', blob, audioFileName(blob));
      form.append('mode', button.dataset.dictateMode || 'full');
      const result = await api('/api/admin/dictate', { method: 'POST', body: form });
      insertDictatedText(target, result.text);
      showToast(result.cleaned ? 'Dictation added' : 'Dictation added without cleanup', result.cleaned ? '' : 'error');
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      button.dataset.state = '';
      button.classList.remove('is-working');
      label.textContent = 'Dictate';
      button.__recorder = null;
    }
    return;
  }

  try {
    button.__recorder = await startRecording({
      onTick: (seconds) => { timer.textContent = fmtDuration(seconds); },
    });
    button.dataset.state = 'recording';
    button.classList.add('is-recording');
    label.textContent = 'Stop';
    timer.textContent = '0:00';
  } catch (error) {
    showToast(error.message, 'error');
  }
}

/** Drops dictated text in at the cursor, keeping a sensible space or blank line. */
function insertDictatedText(target, text) {
  if (!text) return;
  const before = target.value.slice(0, target.selectionStart ?? target.value.length);
  const after = target.value.slice(target.selectionEnd ?? target.value.length);
  const needsGap = before.trim() && !/\n\s*$/.test(before);
  const joined = `${before}${needsGap ? (before.endsWith(' ') ? '' : ' ') : ''}${text}${after ? '' : ''}`;
  target.value = joined + after;
  const caret = joined.length;
  target.focus();
  target.setSelectionRange(caret, caret);
  target.dispatchEvent(new Event('input', { bubbles: true }));
}

/* The voice note block in the review drawer: record, play back, re-record, remove.
   A note can carry the whole reply, so the written boxes may be left empty. */
function voiceNoteBlock(record) {
  const type = record.type === 'checkin' ? 'checkin' : 'homework';
  const row = type === 'checkin' ? record.checkin : record.homework;
  const note = row?.voice_note;
  if (!voiceSupported() && !note) {
    return '<div class="voice-note-card"><div class="muted small">This browser cannot record audio, so voice notes are unavailable here.</div></div>';
  }
  return `<div class="voice-note-card" id="voice-note-card" data-voice-type="${type}" data-voice-id="${row.id}">
    <div class="voice-note-head">
      <span class="voice-note-title">${svg.mic} Voice note</span>
      <span class="muted small" id="voice-note-hint">${note ? `Recorded ${escapeHtml(fmtDate(note.recordedAt, { time: true, weekday: true, dateStyle: 'short' }))}` : 'Optional. Students hear this alongside your written feedback.'}</span>
    </div>
    <div class="voice-note-body" id="voice-note-body">${note ? voiceNotePlayer(note, true) : voiceNoteRecorder()}</div>
  </div>`;
}

function voiceNotePlayer(note, admin = false) {
  return `<div class="voice-player">
    <audio controls preload="none" src="${escapeHtml(note.url)}"></audio>
    <span class="voice-length">${fmtDuration(note.seconds)}</span>
    ${admin ? '<button type="button" class="btn small" id="voice-note-rerecord">Re-record</button><button type="button" class="btn small danger" id="voice-note-delete">Remove</button>' : ''}
  </div>`;
}

function voiceNoteRecorder() {
  return `<div class="voice-recorder">
    <button type="button" class="btn record-btn" id="voice-note-record">${svg.mic} Record a voice note</button>
    <span class="record-status" id="voice-note-status"></span>
    <span class="level-meter" id="voice-note-level"><i></i></span>
  </div>`;
}

let voiceNoteRecording = null;

function bindVoiceNote() {
  const card = document.getElementById('voice-note-card');
  if (!card) return;
  const body = document.getElementById('voice-note-body');
  const type = card.dataset.voiceType;
  const id = card.dataset.voiceId;

  document.getElementById('voice-note-rerecord')?.addEventListener('click', () => {
    body.innerHTML = voiceNoteRecorder();
    bindVoiceNote();
  });

  document.getElementById('voice-note-delete')?.addEventListener('click', async () => {
    if (!await askConfirm({ title: 'Remove this voice note?', message: 'The recording is deleted and the student will no longer hear it.', confirmLabel: 'Remove', danger: true })) return;
    try {
      const row = await api(`/api/admin/voice-note/${type}/${id}`, { method: 'DELETE' });
      applyVoiceNoteRow(row);
      body.innerHTML = voiceNoteRecorder();
      document.getElementById('voice-note-hint').textContent = 'Optional. Students hear this alongside your written feedback.';
      bindVoiceNote();
      showToast('Voice note removed');
    } catch (error) { showToast(error.message, 'error'); }
  });

  const button = document.getElementById('voice-note-record');
  if (!button) return;
  const status = document.getElementById('voice-note-status');
  const level = document.getElementById('voice-note-level');

  button.addEventListener('click', async () => {
    if (voiceNoteRecording) {
      button.disabled = true;
      status.textContent = 'Saving…';
      level.classList.remove('is-live');
      try {
        const { blob, seconds } = await voiceNoteRecording.stop();
        voiceNoteRecording = null;
        if (seconds < 0.6) throw new Error('That recording was too short.');
        const form = new FormData();
        form.append('audio', blob, audioFileName(blob));
        form.append('seconds', String(Math.round(seconds)));
        const row = await api(`/api/admin/voice-note/${type}/${id}`, { method: 'POST', body: form });
        applyVoiceNoteRow(row);
        body.innerHTML = voiceNotePlayer(row.voice_note, true);
        document.getElementById('voice-note-hint').textContent = `Recorded ${fmtDate(row.voice_note.recordedAt, { time: true, weekday: true, dateStyle: 'short' })}`;
        bindVoiceNote();
        showToast('Voice note saved');
      } catch (error) {
        voiceNoteRecording = null;
        showToast(error.message, 'error');
        button.disabled = false;
        button.classList.remove('is-recording');
        button.innerHTML = `${svg.mic} Record a voice note`;
        status.textContent = '';
      }
      return;
    }
    try {
      voiceNoteRecording = await startRecording({
        onTick: (seconds) => { status.textContent = fmtDuration(seconds); },
        onLevel: (value) => { level.style.setProperty('--level', value.toFixed(2)); },
      });
      level.classList.add('is-live');
      button.classList.add('is-recording');
      button.innerHTML = `${svg.stop} Stop recording`;
      status.textContent = '0:00';
    } catch (error) { showToast(error.message, 'error'); }
  });
}

/** Keeps the in-memory tracker row in step with the server after a voice-note change. */
function applyVoiceNoteRow(row) {
  const record = state.activeReview;
  if (!record) return;
  const target = record.type === 'checkin' ? record.checkin : record.homework;
  if (target) Object.assign(target, row);
}

function effectiveDeadline(assignment) {
  const deadline = new Date(assignment.deadline_at).getTime();
  const reopened = assignment.reopened_until ? new Date(assignment.reopened_until).getTime() : 0;
  return Math.max(deadline, reopened || 0);
}

/* Work is still open when the deadline is soft, whatever the clock says. Showing
   it as missed while the server would still accept the submission is worse than
   showing it as late. */
function assignmentClosed(assignment, now = Date.now()) {
  return assignment.hard_deadline !== false && now > effectiveDeadline(assignment);
}

function attendanceState(attendance) {
  if (attendance?.status === 'live') return { tone: 'green', icon: 'camera', label: 'Live', hint: 'Attended live' };
  if (!attendance || attendance.status === 'unknown') return { tone: 'grey', icon: 'camera', label: 'No record', hint: 'No attendance recorded for this week yet' };
  return { tone: 'red', icon: 'x', label: 'Not live', hint: 'Did not attend live. Watching the recording does not count.' };
}

/* Student-facing colours. Orange is reserved for the teacher's own tracker, where
   it means "this is waiting on you". From a student's side, handing work in is a
   good outcome, so submitted is green and the label carries the difference. */
function homeworkState(submission, assignment, now = Date.now()) {
  // A soft deadline accepts late work and says so rather than hiding it.
  if (submission?.submitted_late && submission.status !== 'draft') {
    return submission.status === 'returned'
      ? { tone: 'green', icon: 'book', label: 'Returned', hint: 'Handed in late, and marked' }
      : { tone: 'green', icon: 'book', label: 'Submitted late', hint: 'Handed in after the deadline' };
  }
  if (submission?.status === 'returned') return { tone: 'green', icon: 'book', label: 'Returned', hint: 'Corrections and feedback have been returned. Open it to read them.' };
  if (submission?.status === 'submitted') return { tone: 'green', icon: 'book', label: 'Submitted', hint: 'Submitted. Open it to see what you sent.' };
  if (assignmentClosed(assignment, now)) return { tone: 'red', icon: 'x', label: 'Missed', hint: 'The deadline passed without a submission' };
  if (now > effectiveDeadline(assignment)) return { tone: 'grey', icon: 'book', label: 'Open, late', hint: 'Past the deadline but still accepting submissions' };
  return { tone: 'grey', icon: 'book', label: 'To do', hint: 'Open and not submitted yet' };
}

function checkinState(checkin, week, now = Date.now()) {
  if (checkin?.status === 'returned') return { tone: 'green', icon: 'talk', label: 'Returned', hint: 'Your teacher has replied. Open it to read the reply.' };
  if (checkin?.status === 'submitted') return { tone: 'green', icon: 'talk', label: 'Submitted', hint: 'Submitted. Open it to see what you sent.' };
  if (week.checkin_enabled === false) return { tone: 'grey', icon: 'talk', label: 'Off', hint: 'No check-in was set for this week' };
  /* Before it opens it is still worth seeing, so it is on the calendar from the
     start of its week saying when it can be done rather than appearing out of
     nowhere on the Friday. */
  if (week.checkin_release_at && now < new Date(week.checkin_release_at).getTime()) {
    return { tone: 'grey', icon: 'talk', label: 'Opens Friday',
      hint: `Opens ${fmtDate(week.checkin_release_at, { weekday: true, time: true, dateStyle: 'short' })}` };
  }
  if (now > new Date(week.checkin_due_at).getTime()) {
    // A soft deadline keeps accepting late check-ins, so it is not a miss.
    return week.checkin_hard_deadline === false
      ? { tone: 'grey', icon: 'talk', label: 'Open, late', hint: 'Past the deadline but still accepting check-ins' }
      : { tone: 'red', icon: 'x', label: 'Missed', hint: 'The check-in deadline passed without a submission' };
  }
  return { tone: 'grey', icon: 'talk', label: 'To do', hint: 'Open and not submitted yet' };
}

/* Authentication */
function renderAuth(mode = 'login', message = '') {
  const resetToken = new URLSearchParams(location.search).get('reset');
  if (resetToken) mode = 'reset';
  const copy = {
    login: ['Welcome back', 'Sign in to see your class, your homework and your feedback.'],
    forgot: ['Reset your password', 'Enter your email and we will send a secure reset link.'],
    reset: ['Choose a new password', 'This reset link expires after one hour.'],
    change: ['Protect your account', 'Choose your own strong password before continuing.'],
    avatar: ['Add your photograph', 'One more thing, then you are in.'],
  }[mode];
  app.innerHTML = `
    <main class="auth-shell">
      <section class="auth-art">
        ${brandLockup(false, true)}
        <div class="auth-copy">
          <h1>Class Portal</h1>
          <p>Everything for your Irish course in one place: your class, your weekly check-in, your homework, and the corrections and feedback that come back to you.</p>
          <div class="auth-feature-list">
            <div class="auth-feature"><span>✓</span><span>See what is due and when, and work through it one question at a time.</span></div>
            <div class="auth-feature"><span>✓</span><span>Your answers save as you go, so you can stop and pick it up later.</span></div>
            <div class="auth-feature"><span>✓</span><span>Read your corrections and listen back to your teacher's voice notes.</span></div>
          </div>
        </div>
        <figure class="auth-proverb">
          <blockquote lang="ga">Tá Gaeilge bhriste níos fearr ná Béarla cliste!</blockquote>
          <figcaption>Broken Irish is better than clever English.</figcaption>
        </figure>
      </section>
      <section class="auth-form-side">
        <div class="auth-card">
          ${brandLockup()}
          <h2>${copy[0]}</h2><p>${copy[1]}</p>
          <div id="auth-message">${message ? `<div class="success-banner">${escapeHtml(message)}</div>` : ''}</div>
          ${mode === 'login' ? loginForm()
            : mode === 'forgot' ? forgotForm()
            : mode === 'reset' ? resetForm(resetToken)
            : mode === 'avatar' ? avatarForm()
            : changePasswordForm(true)}
        </div>
      </section>
    </main>`;
  bindAuth(mode);
}

function loginForm() {
  return `<form id="login-form">
    <div class="form-field"><label>Email address</label><input name="email" type="email" autocomplete="email" required></div>
    <div class="form-field"><div class="input-row"><label>Password</label><button class="text-link" type="button" id="forgot-link">Forgot password?</button></div><input name="password" type="password" autocomplete="current-password" required></div>
    <button class="btn primary auth-submit" type="submit">Sign in</button>
    <p class="auth-note">Your account is created by Gaeilgeoir Guides. Contact support if you have not received your login details.</p>
  </form>`;
}

function forgotForm() {
  return `<form id="forgot-form">
    <div class="form-field"><label>Email address</label><input name="email" type="email" autocomplete="email" required></div>
    <button class="btn primary auth-submit" type="submit">Send reset link</button>
    <button class="text-link" style="margin-top:16px" type="button" id="back-login">Back to sign in</button>
  </form>`;
}

function resetForm(token) {
  return `<form id="reset-form" data-token="${escapeHtml(token || '')}">
    <div class="form-field"><label>New password</label><input id="new-password" name="password" type="password" autocomplete="new-password" required></div>
    ${passwordRules()}
    <button class="btn primary auth-submit" type="submit">Set new password</button>
  </form>`;
}

function changePasswordForm(firstLogin = false) {
  return `<form id="change-password-form">
    <div class="form-field"><label>${firstLogin ? 'Temporary password' : 'Current password'}</label><input name="currentPassword" type="password" autocomplete="current-password" required></div>
    <div class="form-field"><label>New password</label><input id="new-password" name="newPassword" type="password" autocomplete="new-password" required></div>
    ${passwordRules()}
    <button class="btn primary auth-submit" type="submit">Save new password</button>
    ${firstLogin ? '<p class="auth-note">You will remain signed in on this device after changing your password.</p>' : ''}
  </form>`;
}

/* Asked for once, on the way in, after the password is set. Not skippable and
   not buried in settings: a feed of faces only works if everybody has one, and
   the only moment everybody reliably passes through is this one.

   The picture is previewed before it is sent, because nobody should discover
   what they uploaded by seeing it on the feed. */
function avatarForm() {
  return `<form id="avatar-form">
    <div class="avatar-pick">
      <div class="avatar-preview" id="avatar-preview">${svg.camera2}</div>
      <div>
        <button type="button" class="btn" id="choose-avatar">Choose a photograph</button>
        <p class="muted small">A clear photo of your face. JPEG, PNG or WebP, up to 6MB. Your class sees it beside anything you post.</p>
      </div>
    </div>
    <input type="file" id="avatar-input" accept="image/jpeg,image/png,image/webp" class="hidden">
    <button class="btn primary auth-submit" type="submit" id="avatar-save" disabled>Save and continue</button>
  </form>`;
}

function passwordRules() {
  return `<div class="password-rules" id="password-rules"><span data-rule="length">12+ characters</span><span data-rule="lower">Lowercase</span><span data-rule="upper">Uppercase</span><span data-rule="number">Number</span><span data-rule="symbol">Symbol</span></div>`;
}

function updatePasswordRules(value) {
  const rules = {
    length: value.length >= 12,
    lower: /[a-z]/.test(value),
    upper: /[A-Z]/.test(value),
    number: /[0-9]/.test(value),
    symbol: /[^A-Za-z0-9]/.test(value),
  };
  document.querySelectorAll('#password-rules [data-rule]').forEach((element) => element.classList.toggle('ok', rules[element.dataset.rule]));
}

function authError(error) {
  document.getElementById('auth-message').innerHTML = `<div class="error-banner">${escapeHtml(error.message)}</div>`;
}

function bindAuth(mode) {
  document.getElementById('forgot-link')?.addEventListener('click', () => renderAuth('forgot'));
  document.getElementById('back-login')?.addEventListener('click', () => renderAuth('login'));
  document.getElementById('new-password')?.addEventListener('input', (event) => updatePasswordRules(event.target.value));
  document.getElementById('login-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { email: form.get('email'), password: form.get('password') } });
      state.user = data.user;
      try { history.replaceState({}, '', location.pathname); } catch {}
      if (state.user.mustChangePassword) return renderAuth('change');
      if (state.user.mustSetAvatar && !state.user.hasAvatar) return renderAuth('avatar');
      await loadApplication();
    } catch (error) { authError(error); }
  });
  document.getElementById('forgot-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const data = await api('/api/auth/forgot-password', { method: 'POST', body: { email: form.get('email') } });
      renderAuth('login', data.message);
    } catch (error) { authError(error); }
  });
  document.getElementById('reset-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api('/api/auth/reset-password', { method: 'POST', body: { token: event.currentTarget.dataset.token, newPassword: form.get('password') } });
      try { history.replaceState({}, '', location.pathname); } catch {}
      renderAuth('login', 'Your password was reset. You can now sign in.');
    } catch (error) { authError(error); }
  });
  document.getElementById('change-password-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await api('/api/auth/change-password', { method: 'POST', body: { currentPassword: form.get('currentPassword'), newPassword: form.get('newPassword') } });
      state.user.mustChangePassword = false;
      showToast('Password changed');
      // Straight on to the photograph rather than into the portal, so the ask
      // lands while somebody is still in setting-up mode.
      if (state.user.mustSetAvatar && !state.user.hasAvatar) return renderAuth('avatar');
      await loadApplication();
    } catch (error) { authError(error); }
  });

  if (mode === 'avatar') bindAvatarForm();
}

/* Changing a photograph after the first one. The same endpoint, the same
   preview-before-send, and the picture on screen is refreshed rather than left
   showing the cached old one. */
function bindAccountPhoto() {
  const input = document.getElementById('acct-photo-input');
  const preview = document.getElementById('acct-avatar');
  if (!input) return;
  document.getElementById('acct-change-photo').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) return showToast('That photograph is over 6MB. Try a smaller one.', 'error');
    const reader = new FileReader();
    reader.onload = () => { preview.innerHTML = `<img src="${reader.result}" alt="">`; };
    reader.readAsDataURL(file);
    const form = new FormData();
    form.append('avatar', file);
    try {
      await api('/api/auth/avatar', { method: 'POST', body: form });
      state.user.hasAvatar = true;
      state.user.mustSetAvatar = false;
      showToast('Photograph updated');
    } catch (error) { showToast(error.message, 'error'); }
    input.value = '';
  });
}

function bindAvatarForm() {
  const input = document.getElementById('avatar-input');
  const preview = document.getElementById('avatar-preview');
  const save = document.getElementById('avatar-save');
  let chosen = null;

  document.getElementById('choose-avatar').addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) return showToast('That photograph is over 6MB. Try a smaller one.', 'error');
    chosen = file;
    // Shown before it is sent: nobody should find out what they uploaded by
    // seeing it appear on the feed.
    const reader = new FileReader();
    reader.onload = () => { preview.innerHTML = `<img src="${reader.result}" alt="">`; };
    reader.readAsDataURL(file);
    save.disabled = false;
  });

  document.getElementById('avatar-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!chosen) return;
    const form = new FormData();
    form.append('avatar', chosen);
    save.disabled = true;
    try {
      await api('/api/auth/avatar', { method: 'POST', body: form });
      state.user.mustSetAvatar = false;
      state.user.hasAvatar = true;
      await loadApplication();
      showToast('Go raibh maith agat');
    } catch (error) { save.disabled = false; authError(error); }
  });
}

/* Shell */
/* The sidebar is hidden on a phone, so without this there is no way to move
   between screens at all. A bar across the bottom is where a thumb already is,
   and it is what every app a student uses does. */
function mobileNav() {
  const buttons = state.user.role === 'admin'
    ? [
        ['tracker', svg.grid, 'Tracker'],
        ['assignments', svg.calendar, 'Calendar'],
        ['courses', svg.cap, 'Courses'],
        ['community', svg.board, 'Board'],
      ]
    : [
        ['calendar', svg.calendar, 'Calendar'],
        ['tracker', svg.grid, 'Tracker'],
        ['courses', svg.cap, 'Courses'],
        ...(state.studentData?.sraith ? [['sraith', svg.pictures, 'Sraith']] : []),
        // The room, once the portal has one: on a phone the bottom bar is the
        // navigation, and a tab that only exists in a sidebar is no tab at all.
        ...(state.studentData?.liveClassroom ? [['live', svg.video, 'Live']] : []),
        ...(state.studentData?.hasCommunity ? [['community', svg.board, 'Board']] : []),
        // Only while there is a mock oral to book or one booked, so it is not a dead tab the rest of the year.
        ...(state.studentData?.mockOral ? [['mockoral', svg.mic, 'Mock oral']] : []),
        // The private line, which on a phone had no way in: the sidebar it sits in is hidden there.
        ['private', svg.lock, 'Message'],
      ];
  const badge = (view) => {
    if (view === 'community') return state.studentData?.communityUnread || 0;
    if (view === 'tracker' && state.user.role !== 'admin') return state.studentData?.notifications || 0;
    return 0;
  };
  const attribute = state.user.role === 'admin' ? 'data-admin-view' : 'data-student-view';
  return `<nav class="mobile-nav">${buttons.map(([view, icon, label]) => {
    const count = badge(view);
    const liveDot = view === 'live' && (state.studentData?.liveNow || state.studentData?.nextClass?.live);
    return `<button class="mnav ${state.view === view ? 'on' : ''} ${liveDot ? 'is-live' : ''}" ${attribute}="${view}">
      <span class="mnav-icon">${icon}${count ? `<i>${count}</i>` : ''}${liveDot ? '<b class="mnav-live"></b>' : ''}</span>
      <span>${label}</span>
    </button>`;
  }).join('')}</nav>`;
}

function shell({ nav, content, title, roleLabel, notificationCount = 0 }) {
  app.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="sidebar-brand">${brandLockup()}</div>
        ${nav}
      </aside>
      <main class="main">
        <header class="topbar">
          <div class="breadcrumb"><span>Gaeilgeoir Guides</span><span>/</span><strong>${escapeHtml(title)}</strong></div>
          <div class="top-actions">
            ${notificationCount ? `<span class="nav-badge" title="${notificationCount} new piece${notificationCount === 1 ? '' : 's'} of feedback">${notificationCount}</span>` : ''}
            <button class="user-chip" id="account-menu-top">${boardAvatar(me(), 'sm')}<span class="user-chip-copy"><strong>${escapeHtml(state.user.name)}</strong><span>${escapeHtml(roleLabel)}</span></span></button>
          </div>
        </header>
        <div class="content">${taskBar()}${mockOralBar()}${content}</div>
      </main>
      ${mobileNav()}
    </div>`;
  document.getElementById('account-menu-top')?.addEventListener('click', openAccountModal);
  document.getElementById('address-task')?.addEventListener('click', openAddressModal);
  bindShellNavigation();
  // Framed by the gg-hub shell: say which screen is up, so the shell knows the frame is alive.
  if (document.body.classList.contains('embedded')) {
    try {
      const at = document.elementFromPoint(200, 200);
      window.parent.postMessage({ source: 'gg-portal', ready: true, view: state.view, title, height: document.body.scrollHeight, width: document.body.clientWidth, scrollY: window.scrollY, at: at ? `${at.tagName}.${at.className}` : null, visible: document.visibilityState, bodyBg: getComputedStyle(document.body).backgroundColor, opacity: getComputedStyle(document.body).opacity }, '*');
    } catch {}
  }
}

/* Settings open from the name in the top right rather than the sidebar, which
   keeps the sidebar to the two things a student is actually here to do.
   Leaving the course sits two disclosures deep: present for anyone who needs it,
   invisible to everyone who does not. */
/* Feedback is only worth writing if it gets read. Nothing about this is visible
   to students: they are told when new feedback arrives, never that opening it
   is recorded. */
async function openFeedbackReadReport() {
  const classId = state.activeClassId || state.classes?.[0]?.id;
  if (!classId) return showToast('Open a class first.', 'error');
  let report;
  try { report = await api(`/api/admin/reports/feedback-read/${classId}`); }
  catch (error) { return showToast(error.message, 'error'); }

  const { totals, students, unopened } = report;
  const tone = totals.rate !== null && totals.rate >= 70 ? 'good' : 'warn';
  const wait = totals.medianHoursToOpen === null
    ? ''
    : totals.medianHoursToOpen < 1
      ? `Typically opened within the hour.`
      : totals.medianHoursToOpen < 48
        ? `Typically opened after about ${totals.medianHoursToOpen} hours.`
        : `Typically opened after about ${Math.round(totals.medianHoursToOpen / 24)} days.`;

  modal({
    title: 'Feedback opened',
    subtitle: `${report.class.label} · run ${fmtDate(report.generatedAt, { time: true })}`,
    wide: true,
    body: `
      ${totals.returned === 0
        ? '<div class="empty-state"><h3>Nothing returned yet</h3><p>This report fills in once you have returned feedback to somebody.</p></div>'
        : `<div class="report-headline">
             <div><div class="engagement-value">${totals.rate}%</div><div class="engagement-label">Opened</div></div>
             <div class="report-headline-detail">
               <div class="meter"><span class="${tone}" style="width:${totals.rate}%"></span></div>
               <p class="muted small">${totals.opened} of ${totals.returned} returned pieces have been opened. ${escapeHtml(wait)}</p>
             </div>
           </div>
           <div class="section-title">By student</div>
           <table class="report-table">
             <thead><tr><th>Student</th><th>Opened</th><th>Rate</th><th>Last opened</th></tr></thead>
             <tbody>${students.map((row) => `<tr class="${row.withdrawn ? 'is-withdrawn' : ''}">
               <td><button class="text-link" data-open-student="${row.id}">${escapeHtml(row.name)}</button>${row.withdrawn ? ' <span class="pill red">Withdrawn</span>' : ''}</td>
               <td>${row.opened} of ${row.returned}</td>
               <td>${row.rate === null ? '—' : `<span class="pill ${row.rate >= 70 ? 'green' : row.rate === 0 ? 'red' : 'orange'}">${row.rate}%</span>`}</td>
               <td class="muted small">${row.lastOpened ? escapeHtml(fmtDate(row.lastOpened, { dateStyle: 'medium' })) : 'Never'}</td>
             </tr>`).join('')}</tbody>
           </table>
           ${unopened.length ? `<div class="section-title">Never opened (${unopened.length})</div>
             <table class="report-table">
               <thead><tr><th>Student</th><th>Piece</th><th>Returned</th></tr></thead>
               <tbody>${unopened.map((row) => `<tr>
                 <td><button class="text-link" data-open-student="${row.studentId}">${escapeHtml(row.name)}</button></td>
                 <td>${escapeHtml(row.title)}<span class="muted small"> · ${row.kind === 'checkin' ? 'check-in' : 'homework'}</span></td>
                 <td class="muted small">${escapeHtml(fmtDate(row.returnedAt, { dateStyle: 'medium' }))}</td>
               </tr>`).join('')}</tbody>
             </table>` : '<div class="all-in stack-top">Everything you have returned has been opened.</div>'}`}`,
    footer: `<button class="btn" id="copy-read-report">Copy as text</button><button class="btn primary" data-close-modal>Done</button>`,
    onOpen() {
      modalRoot.querySelectorAll('[data-open-student]').forEach((button) =>
        button.addEventListener('click', () => openStudentProfile(button.dataset.openStudent)));
      document.getElementById('copy-read-report').addEventListener('click', async () => {
        const lines = [
          `Feedback opened — ${report.class.label}`,
          `${totals.opened} of ${totals.returned} opened (${totals.rate ?? 0}%)`,
          '',
          ...students.map((row) => `${row.name}: ${row.opened} of ${row.returned}${row.rate === null ? '' : ` (${row.rate}%)`}`),
          ...(unopened.length ? ['', 'Never opened:', ...unopened.map((row) => `${row.name} — ${row.title}`)] : []),
        ].join('\n');
        try { await navigator.clipboard.writeText(lines); showToast('Report copied'); }
        catch { showToast('Could not copy', 'error'); }
      });
    },
  });
}

/* The switch every board notice points at.
   ------------------------------------------------------------------
   These are on by default, because a board nobody hears about is a board nobody
   reads. Being able to turn them off has to be equally plain: somebody who
   cannot find this switch uses the one their mail client provides instead, and a
   spam complaint costs the sending domain far more than an unsubscribe ever
   does. Every notice carries a line saying where this is. */
function notificationSettings() {
  return `<div class="section-title stack-top">Notifications</div>
    <p class="muted small">Emails about the class board. Turning these off does not affect homework reminders or anything about your own work.</p>
    <label class="toggle-row"><span class="toggle"><input id="notify-posts" type="checkbox"><span></span></span>
      Email me when there is a new post</label>
    <label class="toggle-row"><span class="toggle"><input id="notify-replies" type="checkbox"><span></span></span>
      Email me when somebody replies to a post I am part of</label>`;
}

/* Loaded after the dialog is drawn rather than before it opens, so Settings
   still opens instantly if this request is slow or fails. */
async function bindNotificationSettings() {
  const posts = document.getElementById('notify-posts');
  const replies = document.getElementById('notify-replies');
  if (!posts || !replies) return;
  try {
    const current = await api('/api/auth/notifications');
    posts.checked = current.boardPosts !== false;
    replies.checked = current.boardReplies !== false;
  } catch { posts.checked = true; replies.checked = true; }

  const save = async (box, key) => {
    const wanted = box.checked;
    try {
      await api('/api/auth/notifications', { method: 'PUT', body: { [key]: wanted } });
      showToast(wanted ? 'Emails on' : 'Emails off');
    } catch (error) {
      // Put the switch back rather than leaving it showing something untrue.
      box.checked = !wanted;
      showToast(error.message, 'error');
    }
  };
  posts.addEventListener('change', () => save(posts, 'boardPosts'));
  replies.addEventListener('change', () => save(replies, 'boardReplies'));
}

function openAccountModal() {
  const student = state.user.role === 'student';
  const withdrawn = state.studentData?.withdrawnAt;
  modal({
    title: 'Settings',
    subtitle: `${state.user.name} · ${state.user.email}`,
    body: `<div class="acct-photo">
        <div class="avatar-preview" id="acct-avatar">${state.user.hasAvatar
          ? `<img src="/api/media/avatar/${state.user.id}?t=${Date.now()}" alt="">`
          : svg.camera2}</div>
        <div>
          <button type="button" class="btn" id="acct-change-photo">${state.user.hasAvatar ? 'Change photograph' : 'Add a photograph'}</button>
          <p class="muted small">Your class sees this beside anything you post.</p>
        </div>
        <input type="file" id="acct-photo-input" accept="image/jpeg,image/png,image/webp" class="hidden">
      </div>
      ${notificationSettings()}
      ${changePasswordForm(false)}
      ${student ? (withdrawn
        ? `<div class="notice stack-top"><strong>You have withdrawn from this course.</strong><span>Recorded ${escapeHtml(fmtDate(withdrawn, { dateStyle: 'medium' }))}. No further work is expected and reminders have stopped. Everything you submitted is still here.</span></div>`
        : `<details class="options-block stack-top">
            <summary>Options</summary>
            <div class="options-body">
              <details class="options-block nested">
                <summary>Stepping Back</summary>
                <div class="options-body">
                  <p>If you must step back from the course for whatever reason please fill in the below form.</p>
                  <button class="btn" id="open-withdrawal">Course withdrawal form</button>
                </div>
              </details>
            </div>
          </details>`) : ''}
      ${student ? '' : `<details class="options-block stack-top">
        <summary>Reports</summary>
        <div class="options-body">
          <p>Run a report on the class you are currently looking at.</p>
          <button class="btn" id="open-read-report">Feedback opened</button>
        </div>
      </details>`}`,
    footer: `<button class="btn danger" id="logout-button">Log out</button><button class="btn" data-close-modal>Close</button>`,
    onOpen() {
      bindAccountPhoto();
      bindNotificationSettings();
      document.getElementById('new-password')?.addEventListener('input', (event) => updatePasswordRules(event.target.value));
      document.getElementById('change-password-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        try {
          await api('/api/auth/change-password', { method: 'POST', body: { currentPassword: form.get('currentPassword'), newPassword: form.get('newPassword') } });
          closeModal(); showToast('Password changed');
        } catch (error) { showToast(error.message, 'error'); }
      });
      document.getElementById('open-withdrawal')?.addEventListener('click', openWithdrawalForm);
      document.getElementById('open-read-report')?.addEventListener('click', openFeedbackReadReport);
      document.getElementById('logout-button').addEventListener('click', logout);
    },
  });
}

async function logout() {
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
  state.user = null; closeModal(); renderAuth('login');
}

/* Mock orals
   ------------------------------------------------------------------
   The teacher sets a date and a number of examiners. Every examiner works the
   same seventeen twenty minute orals, so the day's places are examiners x 17.
   A student sees only the times; the portal hands each booking to the lowest
   numbered examiner who is free, which is why a time stays open until every
   examiner has it filled. */
function moClock(clock) {
  const [hour, minute] = String(clock).split(':').map(Number);
  return `${((hour + 11) % 12) + 1}:${String(minute).padStart(2, '0')}${hour < 12 ? 'am' : 'pm'}`;
}

/* A calendar day, drawn at noon so no timezone can tip it into the day before. */
function moDate(date, short = false) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-IE', short
    ? { weekday: 'short', day: 'numeric', month: 'short' }
    : { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/,/g, '');
}

/* The same wording from a timestamp, always in Irish time: the orals happen in
   Ireland wherever the student's laptop thinks it is. */
function moTime(value) {
  const parts = new Intl.DateTimeFormat('en-IE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Dublin' }).format(new Date(value));
  return moClock(parts);
}

const moPlural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function moMeter(day) {
  return `<span class="mo-meter" role="img" aria-label="${day.percent}% of places booked"><i style="width:${Math.min(100, day.percent)}%"></i></span>
    <span class="mo-meter-label"><strong>${day.percent}%</strong> booked · ${day.booked} of ${day.capacity} places</span>`;
}

function moStatusPill(day) {
  if (day.past) return '<span class="pill">Finished</span>';
  return day.bookingOpen
    ? '<span class="pill green">Booking open</span>'
    : `<span class="pill orange">${day.booked ? 'Booking closed' : 'Not open yet'}</span>`;
}

function mockOralsView() {
  const data = state.mockOrals;
  const upcoming = data.days.filter((day) => !day.past);
  const past = data.days.filter((day) => day.past).reverse();
  const row = (day) => `
    <button class="mo-day" data-mo-open="${day.id}">
      <span class="mo-day-date">
        <strong>${escapeHtml(day.label)} · ${escapeHtml(moDate(day.date))}</strong>
        <small>${moPlural(day.examiners, 'examiner')} · ${day.capacity} places</small>
      </span>
      <span class="mo-day-meter">${moMeter(day)}</span>
      ${moStatusPill(day)}
    </button>`;
  return `${pageHeader('Manage', 'Mock orals', 'Set the date and the number of examiners. Students pick a time, and each booking is given an examiner.',
    '<button class="btn primary" id="mo-new">Add a mock oral day</button>')}
    ${upcoming.length ? `<div class="mo-days">${upcoming.map(row).join('')}</div>` : `
      <div class="empty-state mo-empty">
        <h3>No mock oral day set up yet</h3>
        <p>Add the date and how many examiners are working. You will see how many students you can cater for before anyone can book.</p>
        <button class="btn primary" id="mo-new-empty">Add a mock oral day</button>
      </div>`}
    ${past.length ? `<h2 class="mo-subhead">Finished</h2><div class="mo-days">${past.map(row).join('')}</div>` : ''}`;
}

/* The one sum the whole setup turns on, worked out as the teacher types. */
function moSumHtml(examiners, students) {
  const per = state.mockOrals.slotsPerExaminer;
  const places = examiners * per;
  if (!examiners) return '<span class="muted">Enter how many examiners are working.</span>';
  const need = Math.ceil(students / per);
  const fit = !students ? ''
    : places >= students
      ? `<span class="mo-sum-line ok">Enough for all ${moPlural(students, 'student')} who can book, with ${places - students} to spare.</span>`
      : `<span class="mo-sum-line short">Not enough for all ${moPlural(students, 'student')} who can book. You would need ${moPlural(need, 'examiner')}.</span>`;
  return `<span class="mo-sum-big"><strong>${places}</strong> places</span>
    <span class="mo-sum-line">${moPlural(examiners, 'examiner')} × ${per} orals each</span>${fit}`;
}

function openMockOralDayForm(day = null) {
  const data = state.mockOrals;
  const chosen = new Set(day?.classIds || data.classes.map((klass) => klass.id));
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Dublin' });
  modal({
    title: day ? 'Edit mock oral day' : 'Add a mock oral day',
    subtitle: day ? moDate(day.date) : 'Students cannot book until you open it.',
    body: `
      <form id="mo-day-form">
        <div class="form-field">
          <label for="mo-date">Date of the mock orals</label>
          <input id="mo-date" type="date" required min="${today}" value="${day?.date || ''}">
        </div>
        <div class="form-field">
          <label for="mo-examiners">Number of examiners</label>
          <div class="mo-stepper">
            <button type="button" class="btn" data-mo-step="-1" aria-label="One fewer examiner">−</button>
            <input id="mo-examiners" type="number" inputmode="numeric" min="1" max="${data.maxExaminers}" required value="${day?.examiners || ''}" placeholder="0">
            <button type="button" class="btn" data-mo-step="1" aria-label="One more examiner">+</button>
          </div>
          <div class="mo-sum" id="mo-sum" aria-live="polite"></div>
        </div>
        ${data.classes.length ? `<div class="form-field">
          <span class="field-label">Who can book</span>
          <div class="mo-classes">${data.classes.map((klass) => `
            <label class="mo-class"><input type="checkbox" name="mo-class" value="${klass.id}" data-students="${klass.students}" ${chosen.has(klass.id) ? 'checked' : ''}>
              <span>${escapeHtml(klass.label)}</span><small>${moPlural(klass.students, 'student')}</small></label>`).join('')}
          </div>
        </div>` : ''}
        <div class="form-field">
          <label for="mo-note">Note for students <span class="muted">(optional)</span></label>
          <textarea id="mo-note" rows="2" maxlength="600" placeholder="Anything they should know or have ready on the day.">${escapeHtml(day?.note || '')}</textarea>
        </div>
      </form>`,
    footer: `${day ? '<button class="btn danger mo-left-button" id="mo-delete">Delete day</button>' : ''}
      <button class="btn" data-close-modal>Cancel</button>
      <button class="btn primary" id="mo-save">${day ? 'Save changes' : 'Add day'}</button>`,
    onOpen: (box) => {
      const input = box.querySelector('#mo-examiners');
      const boxes = [...box.querySelectorAll('[name="mo-class"]')];
      const redraw = () => {
        const students = boxes.filter((item) => item.checked).reduce((sum, item) => sum + Number(item.dataset.students), 0);
        const count = Math.max(0, Math.min(data.maxExaminers, Math.floor(Number(input.value) || 0)));
        box.querySelector('#mo-sum').innerHTML = moSumHtml(count, students);
      };
      box.querySelectorAll('[data-mo-step]').forEach((button) => button.addEventListener('click', () => {
        const next = (Math.floor(Number(input.value)) || 0) + Number(button.dataset.moStep);
        input.value = Math.max(1, Math.min(data.maxExaminers, next));
        redraw();
      }));
      input.addEventListener('input', redraw);
      boxes.forEach((item) => item.addEventListener('change', redraw));
      redraw();

      box.querySelector('#mo-day-form').addEventListener('submit', (event) => { event.preventDefault(); box.querySelector('#mo-save').click(); });
      box.querySelector('#mo-save').addEventListener('click', async () => {
        const date = box.querySelector('#mo-date').value;
        const examiners = Math.floor(Number(input.value));
        const picked = boxes.filter((item) => item.checked).map((item) => item.value);
        if (!date) return showToast('Pick the date of the mock orals.', 'error');
        if (!(examiners >= 1 && examiners <= data.maxExaminers)) return showToast(`Enter a number of examiners from 1 to ${data.maxExaminers}.`, 'error');
        if (boxes.length && !picked.length) return showToast('Tick at least one class that can book.', 'error');
        const body = {
          date, examiners,
          // Every class ticked is "everyone", so a class added later is included too.
          classIds: !boxes.length || picked.length === boxes.length ? null : picked,
          note: box.querySelector('#mo-note').value,
        };
        if (day && date !== day.date && day.booked) {
          const sure = await askConfirm({
            title: 'Move the date?',
            message: `${moPlural(day.booked, 'student')} ${day.booked === 1 ? 'is' : 'are'} already booked. Each keeps the same time and examiner, and is emailed the new date.`,
            confirmLabel: 'Move and email them',
          });
          if (!sure) return;
        }
        const save = box.querySelector('#mo-save');
        save.disabled = true;
        try {
          if (day) {
            const result = await api(`/api/mock-oral/admin/days/${day.id}`, { method: 'PATCH', body });
            showToast(result.changed ? `Saved. ${moPlural(result.changed, 'student')} emailed about the change.` : 'Saved.');
          } else {
            const created = await api('/api/mock-oral/admin/days', { method: 'POST', body });
            state.mockOralDayId = created.day.id;
            showToast('Day added. Open booking when you are ready.');
          }
          closeModal();
          renderAdmin();
        } catch (error) { save.disabled = false; showToast(error.message, 'error'); }
      });

      box.querySelector('#mo-delete')?.addEventListener('click', async () => {
        const sure = await askConfirm({
          title: 'Delete this day?',
          message: day.booked
            ? `${moPlural(day.booked, 'booking')} will be cancelled, and each student is emailed that the day is not going ahead. This cannot be undone.`
            : 'Nobody has booked yet. This cannot be undone.',
          confirmLabel: 'Delete day', danger: true,
        });
        if (!sure) return;
        try {
          await api(`/api/mock-oral/admin/days/${day.id}`, { method: 'DELETE' });
          state.mockOralDayId = null;
          closeModal();
          showToast('Day deleted.');
          renderAdmin();
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

function mockOralDayView() {
  const { day, timetable, examiners, bookings } = state.mockOralDay;
  const at = new Map(bookings.map((booking) => [`${booking.slot}:${booking.examiner}`, booking]));
  const now = Date.now();

  const rows = timetable.map((row) => {
    if (row.kind === 'break') {
      return `<tr class="mo-break"><th scope="row">${moClock(row.start)}</th>
        <td colspan="${examiners.length + 1}">${escapeHtml(row.label)} until ${moClock(row.end)}. Nobody can book this.</td></tr>`;
    }
    let free = 0;
    const cells = examiners.map((examiner) => {
      const booking = at.get(`${row.slot}:${examiner.number}`);
      if (booking) {
        return `<td><button class="mo-cell booked" data-mo-booking="${booking.id}" title="${escapeHtml(booking.student.email)}">${escapeHtml(booking.student.name)}</button></td>`;
      }
      free += 1;
      return `<td><button class="mo-cell free" data-mo-free="${row.slot}:${examiner.number}" aria-label="Book a student in at ${moClock(row.start)} with Examiner ${examiner.number}">Free</button></td>`;
    }).join('');
    return `<tr><th scope="row">${moClock(row.start)}</th>${cells}
      <td class="mo-left ${free ? '' : 'full'}">${free ? `${free} free` : 'Full'}</td></tr>`;
  }).join('');

  const closed = !day.bookingOpen && !day.past;
  return `
    <button class="text-link mo-back" id="mo-back">${svg.chevronLeft}All mock oral days</button>
    ${pageHeader('Mock orals', `${day.label}: ${moDate(day.date)}`,
      day.past ? 'This day is over.'
        : day.bookingOpen ? 'Booking is open. Students can pick a time now.'
          : day.booked ? 'Booking is closed. Nobody new can book.'
            : 'Booking is closed. Students cannot see this day yet.',
      `<button class="btn" id="mo-edit">Edit day</button>
       <a class="btn" href="/mock-oral/rooms/${day.id}">Live rooms</a>
       <a class="btn" href="/api/mock-oral/admin/days/${day.id}/export.csv" download>Download list</a>
       <button class="btn" id="mo-email" ${day.booked ? '' : 'disabled'}>Email students their details</button>
       ${day.past ? '' : `<button class="btn ${day.bookingOpen ? '' : 'primary'}" id="mo-toggle">${day.bookingOpen ? 'Close booking' : 'Open booking'}</button>`}`)}
    ${closed ? `<div class="mo-banner">
        ${day.booked
    ? `<div><strong>Booking is closed.</strong><span>The ${moPlural(day.booked, 'student')} already booked ${day.booked === 1 ? 'keeps their time' : 'keep their times'} and can still cancel. Open booking to let more students in.</span></div>`
    : '<div><strong>Students cannot see this day yet.</strong><span>Check the examiners below, then open booking.</span></div>'}
      </div>` : ''}
    ${day.past ? '' : `<div class="mo-link">
      <div><strong>Booking link for students</strong><span>${day.bookingOpen
        ? 'Send this or put it in a post. They pick a time and type their name and email. No sign-in.'
        : 'This is the link to send. It shows this day once you open booking.'}</span></div>
      <input id="mo-link-input" readonly value="${escapeHtml(`${location.origin}/mock-oral`)}" aria-label="Booking link">
      <button class="btn" id="mo-copy-link">Copy link</button>
    </div>`}
    <div class="stats mo-stats">
      <div class="stat accent">
        <div class="stat-label">Examiners</div>
        <div class="mo-stat-step">
          <button class="btn small" data-mo-examiners="-1" aria-label="One fewer examiner" ${day.examiners <= 1 ? 'disabled' : ''}>−</button>
          <div class="stat-value">${day.examiners}</div>
          <button class="btn small" data-mo-examiners="1" aria-label="One more examiner" ${day.examiners >= state.mockOrals.maxExaminers ? 'disabled' : ''}>+</button>
        </div>
        <div class="stat-note">${state.mockOrals.slotsPerExaminer} orals each${day.examinersNeeded ? ` · bookings so far need ${day.examinersNeeded}` : ''}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Students you can cater for</div>
        <div class="stat-value">${day.capacity}</div>
        <div class="stat-note">${day.students ? `${moPlural(day.students, 'student')} can book` : 'places in the day'}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Booked</div>
        <div class="stat-value">${day.booked}</div>
        <div class="stat-note">${day.free} places still free</div>
      </div>
      <div class="stat ${day.percent >= 90 ? 'warning' : ''}">
        <div class="stat-label">Slots booked</div>
        <div class="stat-value">${day.percent}%</div>
        <div class="mo-meter"><i style="width:${Math.min(100, day.percent)}%"></i></div>
      </div>
    </div>
    <section class="card mo-grid-card">
      <div class="card-header">
        <div><h2>Who is with which examiner</h2>
        <p>Click a name to see or remove a booking. Click Free to book a student in yourself. Click an examiner to add their name and link.</p></div>
      </div>
      <div class="table-wrap">
        <table class="mo-grid">
          <thead><tr>
            <th scope="col">Time</th>
            ${examiners.map((examiner) => `<th scope="col"><button class="mo-examiner" data-mo-examiner="${examiner.number}">
              <strong>Examiner ${examiner.number}</strong>
              <small>${examiner.name ? escapeHtml(examiner.name) : 'Add name'} · ${examiner.link ? 'link added' : 'no link yet'}</small>
              <small>${examiner.booked} of ${state.mockOrals.slotsPerExaminer} booked</small>
            </button></th>`).join('')}
            <th scope="col" class="mo-left">Left</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>`;
}

async function moChangeExaminers(step) {
  const { day, bookings } = state.mockOralDay;
  const next = day.examiners + step;
  if (next < 1 || next > state.mockOrals.maxExaminers) return;
  if (step < 0) {
    // Asking "move them?" and then refusing is two steps to a no.
    if (next < day.examinersNeeded) {
      showToast(`You need at least ${moPlural(day.examinersNeeded, 'examiner')}: ${day.examinersNeeded} students are booked at the same time. Remove a booking first.`, 'error');
      return;
    }
    const moving = bookings.filter((booking) => booking.examiner > next);
    if (moving.length) {
      const sure = await askConfirm({
        title: `Remove Examiner ${day.examiners}?`,
        message: `${moPlural(moving.length, 'student')} ${moving.length === 1 ? 'is' : 'are'} booked with Examiner ${day.examiners}. ${moving.length === 1 ? 'They keep' : 'They each keep'} the same time, move to another examiner, and are emailed.`,
        confirmLabel: 'Remove and move them',
      });
      if (!sure) return;
    }
  }
  try {
    const result = await api(`/api/mock-oral/admin/days/${day.id}`, { method: 'PATCH', body: { examiners: next } });
    if (result.changed) showToast(`${moPlural(result.changed, 'student')} moved to another examiner and emailed.`);
    renderAdmin();
  } catch (error) { showToast(error.message, 'error'); }
}

function moOpenBooking(id) {
  const { day, bookings, examiners } = state.mockOralDay;
  const booking = bookings.find((row) => row.id === id);
  if (!booking) return;
  const slot = state.mockOralDay.timetable.find((row) => row.slot === booking.slot);
  const examiner = examiners.find((row) => row.number === booking.examiner);
  modal({
    title: booking.student.name,
    subtitle: booking.student.email,
    body: `<dl class="mo-facts">
        <div><dt>Date</dt><dd>${escapeHtml(moDate(day.date))}</dd></div>
        <div><dt>Time</dt><dd>${moClock(slot.start)} to ${moClock(slot.end)}</dd></div>
        <div><dt>Examiner</dt><dd>Examiner ${booking.examiner}${examiner?.name ? ` (${escapeHtml(examiner.name)})` : ''}</dd></div>
      </dl>
      <p class="muted small">Booked ${escapeHtml(fmtDate(booking.bookedAt, { time: true }))}${booking.guest ? '. This email is not a portal account.' : ''}</p>`,
    footer: `<button class="btn danger mo-left-button" id="mo-remove">Remove booking</button><button class="btn" data-close-modal>Close</button>`,
    onOpen: (box) => box.querySelector('#mo-remove').addEventListener('click', async () => {
      const first = booking.student.name.split(' ')[0];
      const upcoming = new Date(booking.startsAt).getTime() > Date.now();
      const sure = await askConfirm({
        title: `Remove ${first}'s booking?`,
        message: upcoming
          ? `The place is freed up, and ${first} is emailed that it is cancelled and can book another time.`
          : 'This oral is already over, so nobody is emailed.',
        confirmLabel: 'Remove booking', danger: true,
      });
      if (!sure) return;
      try {
        await api(`/api/mock-oral/admin/bookings/${booking.id}`, { method: 'DELETE' });
        closeModal();
        showToast(upcoming ? `Removed. ${first} has been emailed.` : 'Removed.');
        renderAdmin();
      } catch (error) { showToast(error.message, 'error'); }
    }),
  });
}

function moOpenFree(key) {
  const [slotNumber, examinerNumber] = key.split(':').map(Number);
  const { day, students, timetable } = state.mockOralDay;
  const slot = timetable.find((row) => row.slot === slotNumber);
  const list = (rows) => rows.length
    ? rows.map((student) => `<button class="mo-pick" data-mo-student="${student.id}"><strong>${escapeHtml(student.name)}</strong><small>${escapeHtml(student.email)}</small></button>`).join('')
    : '<p class="muted small mo-pick-none">Nobody matches. Every student who can book and is not listed already has a time.</p>';
  modal({
    title: 'Book a student in',
    subtitle: `${moDate(day.date, true)}, ${moClock(slot.start)} with Examiner ${examinerNumber}`,
    body: `<input id="mo-find" type="search" placeholder="Search by name or email" autocomplete="off">
      <div class="mo-picks" id="mo-picks">${list(students)}</div>`,
    footer: '<button class="btn" data-close-modal>Cancel</button>',
    onOpen: (box) => {
      const picks = box.querySelector('#mo-picks');
      const bind = () => picks.querySelectorAll('[data-mo-student]').forEach((button) => button.addEventListener('click', async () => {
        const student = students.find((row) => row.id === button.dataset.moStudent);
        button.disabled = true;
        try {
          const result = await api(`/api/mock-oral/admin/days/${day.id}/bookings`, {
            method: 'POST', body: { studentId: student.id, slot: slotNumber, examiner: examinerNumber },
          });
          closeModal();
          showToast(result.emailed ? `Booked. A confirmation has gone to ${student.email}.` : 'Booked. The confirmation email could not be sent.', result.emailed ? undefined : 'error');
          renderAdmin();
        } catch (error) { button.disabled = false; showToast(error.message, 'error'); }
      }));
      box.querySelector('#mo-find').addEventListener('input', (event) => {
        const term = event.target.value.trim().toLowerCase();
        picks.innerHTML = list(students.filter((student) => `${student.name} ${student.email}`.toLowerCase().includes(term)));
        bind();
      });
      bind();
      box.querySelector('#mo-find').focus();
    },
  });
}

function moOpenExaminer(number) {
  const { day, examiners } = state.mockOralDay;
  const examiner = examiners.find((row) => row.number === number);
  modal({
    title: `Examiner ${number}`,
    subtitle: 'The name and link go on each student\'s booking and in their emails.',
    body: `<form id="mo-examiner-form">
        <div class="form-field"><label for="mo-examiner-name">Name <span class="muted">(optional)</span></label>
          <input id="mo-examiner-name" maxlength="80" value="${escapeHtml(examiner.name)}" placeholder="For example: Siobhán"></div>
        <div class="form-field"><label for="mo-examiner-link">Link for their students to join <span class="muted">(optional)</span></label>
          <input id="mo-examiner-link" type="url" maxlength="500" value="${escapeHtml(examiner.link)}" placeholder="https://"></div>
      </form>`,
    footer: '<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="mo-examiner-save">Save</button>',
    onOpen: (box) => {
      const save = async () => {
        try {
          await api(`/api/mock-oral/admin/days/${day.id}/examiners/${number}`, {
            method: 'PUT',
            body: { name: box.querySelector('#mo-examiner-name').value, link: box.querySelector('#mo-examiner-link').value },
          });
          closeModal();
          showToast(`Examiner ${number} saved.`);
          renderAdmin();
        } catch (error) { showToast(error.message, 'error'); }
      };
      box.querySelector('#mo-examiner-form').addEventListener('submit', (event) => { event.preventDefault(); save(); });
      box.querySelector('#mo-examiner-save').addEventListener('click', save);
    },
  });
}

function bindMockOrals() {
  document.getElementById('mo-new')?.addEventListener('click', () => openMockOralDayForm());
  document.getElementById('mo-new-empty')?.addEventListener('click', () => openMockOralDayForm());
  document.querySelectorAll('[data-mo-open]').forEach((button) => button.addEventListener('click', () => {
    state.mockOralDayId = button.dataset.moOpen;
    renderAdmin();
  }));
  document.getElementById('mo-back')?.addEventListener('click', () => { state.mockOralDayId = null; renderAdmin(); });
  if (!state.mockOralDayId || !state.mockOralDay) return;

  const { day, bookings, examiners } = state.mockOralDay;
  document.getElementById('mo-edit')?.addEventListener('click', () => openMockOralDayForm(day));
  document.getElementById('mo-copy-link')?.addEventListener('click', async () => {
    const input = document.getElementById('mo-link-input');
    try { await navigator.clipboard.writeText(input.value); showToast('Link copied'); }
    catch { input.select(); showToast('Press Cmd+C to copy'); }
  });
  document.querySelectorAll('[data-mo-examiners]').forEach((button) =>
    button.addEventListener('click', () => moChangeExaminers(Number(button.dataset.moExaminers))));
  document.querySelectorAll('[data-mo-booking]').forEach((button) =>
    button.addEventListener('click', () => moOpenBooking(button.dataset.moBooking)));
  document.querySelectorAll('[data-mo-free]').forEach((button) =>
    button.addEventListener('click', () => moOpenFree(button.dataset.moFree)));
  document.querySelectorAll('[data-mo-examiner]').forEach((button) =>
    button.addEventListener('click', () => moOpenExaminer(Number(button.dataset.moExaminer))));

  document.getElementById('mo-toggle')?.addEventListener('click', async () => {
    const opening = !day.bookingOpen;
    const sure = await askConfirm(opening
      ? { title: 'Open booking?', message: `Students will see ${moDate(day.date)} in the portal and can book one of ${day.capacity} places straight away.`, confirmLabel: 'Open booking' }
      : { title: 'Close booking?', message: 'Nobody new can book. Students who are already booked keep their time and can still cancel.', confirmLabel: 'Close booking' });
    if (!sure) return;
    try {
      await api(`/api/mock-oral/admin/days/${day.id}`, { method: 'PATCH', body: { bookingOpen: opening } });
      showToast(opening ? 'Booking is open.' : 'Booking is closed.');
      renderAdmin();
    } catch (error) { showToast(error.message, 'error'); }
  });

  document.getElementById('mo-email')?.addEventListener('click', async () => {
    const upcoming = bookings.filter((booking) => new Date(booking.startsAt).getTime() > Date.now());
    if (!upcoming.length) return showToast('Nobody is booked for an oral still to come.', 'error');
    const used = new Set(upcoming.map((booking) => booking.examiner));
    const noLink = examiners.filter((examiner) => used.has(examiner.number) && !examiner.link).length;
    const sure = await askConfirm({
      title: 'Email students their details?',
      message: `${moPlural(upcoming.length, 'student')} will each get their date, time, examiner and link.${noLink ? ` ${moPlural(noLink, 'examiner')} with bookings ${noLink === 1 ? 'has' : 'have'} no link yet, so those students get the details without one.` : ''}`,
      confirmLabel: `Email ${moPlural(upcoming.length, 'student')}`,
    });
    if (!sure) return;
    try {
      const result = await api(`/api/mock-oral/admin/days/${day.id}/email-details`, { method: 'POST' });
      showToast(`Emailed ${result.emailed} of ${moPlural(result.students, 'student')}.`, result.emailed === result.students ? undefined : 'error');
    } catch (error) { showToast(error.message, 'error'); }
  });
}

/* Mock orals, as a student sees them. Each mock oral day is its own event, so
   a student can hold a booking on every one of them: the ones they have booked
   show as tickets, and the days still open show under them, ready to book. */
async function loadMockOral() {
  if (state.mockOralLoading) return;
  state.mockOralLoading = true;
  try { state.mockOral = await api('/api/mock-oral'); }
  catch (error) { state.mockOral = { bookings: [], days: [], failed: true }; showToast(error.message, 'error'); }
  state.mockOralLoading = false;
  if (state.view === 'mockoral') renderStudent();
}

function mockOralBar() {
  const oral = state.studentData?.mockOral;
  if (isAdmin() || !oral || state.view !== 'calendar' || !state.studentData?.class) return '';
  const bookings = oral.bookings || [];
  const open = oral.days || [];
  /* Something still to book comes first: that is the thing to do. */
  if (open.length) {
    const title = bookings.length ? 'Book your next mock oral' : `Book your mock oral${open.length === 1 ? '' : 's'}`;
    const line = bookings.length
      ? `You have ${bookings.length} booked. ${open.length === 1 ? 'One more mock is' : `${open.length} more mocks are`} open.`
      : open.length === 1 ? 'Booking is open. Pick the time that suits you.'
        : `Booking is open for ${open.length} mocks. Pick a time for each one.`;
    return `<a class="task-bar mo-bar" href="/mock-oral?day=${escapeHtml(open[0])}">
      <span class="task-bar-icon">${svg.mic}</span>
      <span class="task-bar-copy"><strong>${title}</strong><small>${line}</small></span>
      <span class="task-bar-go">Pick a time</span>
    </a>`;
  }
  const next = bookings[0];
  const day = new Date(next.startsAt).toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Dublin' }).replace(/,/g, '');
  return `<button class="task-bar mo-bar booked" data-student-view="mockoral">
    <span class="task-bar-icon">${svg.mic}</span>
    <span class="task-bar-copy"><strong>${bookings.length > 1 ? 'Next: ' : ''}Mock ${next.number}, ${escapeHtml(day)} at ${moTime(next.startsAt)}</strong>
      <small>With Examiner ${next.examiner}.${bookings.length > 1 ? ` You have ${bookings.length} booked.` : ''}</small></span>
    <span class="task-bar-go">View</span>
  </button>`;
}

function mockOralView() {
  const data = state.mockOral;
  if (!data) {
    loadMockOral();
    return `${studentHeader()}<div class="mo-loading"><div class="spinner"></div></div>`;
  }
  const bookings = data.bookings || [];
  if (!bookings.length && !data.days.length) {
    return `${studentHeader()}<div class="empty-state"><h3>No mock orals to book right now</h3><p>When booking opens, the times will show here.</p></div>`;
  }
  /* Booking itself happens on the booking page, the same one the link in a
     post or an email opens, so there is one way to do it and not two. Each day
     here opens that page on that day. */
  const open = data.days.length ? `<section class="mo-ticket">
    <div class="mo-ticket-head"><div><strong>${bookings.length ? 'Days you can still book' : `Book your mock oral${data.days.length === 1 ? '' : 's'}`}</strong>
      <small>${data.days.length === 1 ? 'Pick the time that suits you.' : 'Each mock is booked separately. Pick a time for each one.'}</small></div></div>
    <div class="mo-open-days">${data.days.map((day) => (day.full
      ? `<div class="mo-open-day full"><span><strong>${escapeHtml(day.label)}</strong> ${escapeHtml(moDate(day.date))}</span><small>Fully booked</small></div>`
      : `<a class="mo-open-day" href="/mock-oral?day=${escapeHtml(day.date)}"><span><strong>${escapeHtml(day.label)}</strong> ${escapeHtml(moDate(day.date))}</span><span class="btn primary">Pick a time</span></a>`)).join('')}</div>
  </section>` : '';
  return `${studentHeader()}${bookings.map(mockOralTicket).join('')}${open}`;
}

function mockOralTicket(booking) {
  return `<section class="mo-ticket">
    <div class="mo-ticket-head">
      <span class="mo-ticket-tick">${svg.check}</span>
      <div><strong>${escapeHtml(booking.label)}: you are booked</strong><small>${escapeHtml(moDate(booking.date))} at ${moClock(booking.start)}. The details were emailed to you.</small></div>
    </div>
    <dl class="mo-facts">
      <div><dt>Date</dt><dd>${escapeHtml(moDate(booking.date))}</dd></div>
      <div><dt>Time</dt><dd>${moClock(booking.start)} to ${moClock(booking.end)}</dd></div>
      <div><dt>Examiner</dt><dd>Examiner ${booking.examiner}${booking.examinerName ? ` (${escapeHtml(booking.examinerName)})` : ''}</dd></div>
    </dl>
    ${booking.link
      ? `<a class="btn primary mo-join" href="${escapeHtml(booking.link)}" target="_blank" rel="noopener">Join your mock oral</a>`
      : '<p class="mo-soon">Your link to join will be sent to you before the day, and will show here.</p>'}
    ${booking.note ? `<p class="mo-note">${escapeHtml(booking.note)}</p>` : ''}
    ${booking.canCancel ? `<div class="mo-ticket-foot">
      <span>Cannot make it? Cancel so somebody else can have the place. You can then pick another time.</span>
      <button class="btn danger" data-mo-cancel="${booking.id}">Cancel booking</button>
    </div>` : ''}
  </section>`;
}

function bindMockOralStudent() {
  document.querySelectorAll('[data-mo-cancel]').forEach((button) => button.addEventListener('click', async () => {
    const bookingId = button.dataset.moCancel;
    const sure = await askConfirm({
      title: 'Cancel this mock oral?',
      message: 'Your place goes to somebody else. You can pick another time on that day afterwards if one is free.',
      confirmLabel: 'Cancel booking', cancelLabel: 'Keep it', danger: true,
    });
    if (!sure) return;
    try {
      state.mockOral = await api('/api/mock-oral/cancel', { method: 'POST', body: { bookingId } });
      // What is left comes back with it, so the calendar shows that day as bookable again.
      state.studentData.mockOral = {
        bookings: (state.mockOral.bookings || []).map((row) => ({ date: row.date, number: row.number, startsAt: row.startsAt, examiner: row.examiner })),
        days: (state.mockOral.days || []).map((day) => day.date),
        numbers: Object.fromEntries((state.mockOral.days || []).map((day) => [day.date, day.number])),
      };
      showToast('Your booking is cancelled. Your place is open again for somebody else.');
    } catch (error) { showToast(error.message, 'error'); }
    renderStudent();
  }));
}

/* Admin */
function adminNav() {
  const classButtons = state.classes.map((klass) => `
    <button class="nav-button ${state.view === 'tracker' && state.activeClassId === klass.id ? 'active' : ''}" data-admin-view="tracker" data-class-id="${klass.id}">
      <span class="nav-icon">${svg.grid}</span><span><strong style="display:block;font-size:11px">${escapeHtml(klass.programme_name)}</strong><small>${escapeHtml(DAY_NAMES[klass.day_of_week])} · ${escapeHtml(String(klass.start_time).slice(0, 5))}</small></span>
    </button>`).join('');
  return `
    <div class="nav-label">Class trackers</div><nav class="nav">${classButtons}</nav>
    <div class="nav-label">Manage</div><nav class="nav">
      ${adminNavButton('people', svg.users, 'Classes & students')}
      ${adminNavButton('assignments', svg.calendar, 'Calendar')}
      ${adminNavButton('courses', svg.cap, 'Courses')}
      ${adminNavButton('sraith', svg.pictures, 'Sraith Pictiúr')}
      ${adminNavButton('mockorals', svg.mic, 'Mock orals')}
      ${adminNavButton('live', svg.video, state.liveRoom ? 'Live classroom' : 'Studio')}
      ${adminNavButton('plans', svg.grid, 'Plans')}
      ${adminNavButton('checkins', svg.talk, 'Weekly check-ins')}
      ${adminNavButton('community', svg.board, 'Community')}
      ${adminNavButton('attendance', svg.upload, 'Attendance upload')}
      ${adminNavButton('reminders', svg.mail, 'Email reminders')}
      ${adminNavButton('ai', svg.spark, 'Feedback drafting')}
      ${state.user.isSuperAdmin ? adminNavButton('admins', svg.lock, 'Administrators') : ''}
    </nav>`;
}

function adminNavButton(view, icon, label) {
  return `<button class="nav-button ${state.view === view ? 'active' : ''}" data-admin-view="${view}"><span class="nav-icon">${icon}</span>${label}</button>`;
}

/* The teacher's live classroom: the console for running a class, and the
   studio for building lessons, each its own page shown in a frame. */
function liveAdminView() {
  /* Without the live room switched on, this is the studio and nothing else. */
  if (!state.liveRoom) {
    return `${pageHeader('Courses', 'Studio', 'Build a lesson: a video with the phrases to say aloud. Then add it to a course as a practice lesson.')}
    <div class="live-embed admin"><iframe src="${liveUrl('/live/studio.html?embed=1')}" title="Studio" allow="fullscreen" allowfullscreen></iframe></div>`;
  }
  const tab = state.liveTab === 'studio' ? 'studio' : 'console';
  const src = tab === 'studio'
    ? '/live/studio.html?embed=1'
    : `/live/teacher.html?embed=1${state.liveClassId ? `&classId=${encodeURIComponent(state.liveClassId)}` : ''}`;
  return `${pageHeader('Live classroom', tab === 'studio' ? 'Studio' : 'Console',
    tab === 'studio' ? 'Build a lesson: a video with the phrases to say aloud, or a deck to step through in class.' : 'Run the class: put phrases on screen, see who has said them, answer questions privately.',
    `<div class="tab-group"><button class="tab ${tab === 'console' ? 'active' : ''}" data-live-tab="console">Console</button><button class="tab ${tab === 'studio' ? 'active' : ''}" data-live-tab="studio">Studio</button></div>`)}
  <div class="live-embed admin"><iframe src="${src}" title="Live classroom ${tab}"
    allow="camera; microphone; autoplay; fullscreen; display-capture" allowfullscreen></iframe></div>`;
}

function bindShellNavigation() {
  document.querySelectorAll('[data-live-tab]').forEach((button) => button.addEventListener('click', async () => {
    state.liveTab = button.dataset.liveTab;
    await renderAdmin();
  }));
  document.querySelectorAll('[data-admin-view]').forEach((button) => button.addEventListener('click', async () => {
    /* Pressing Courses in the sidebar means "show me the courses", not "stay
       where I am" — so the one being viewed is let go of first. */
    if (button.dataset.adminView === 'courses') { state.course = null; state.lessonId = null; }
    if (button.dataset.adminView === 'sraith') state.sraithSlug = null;
    if (button.dataset.adminView === 'mockorals') state.mockOralDayId = null;
    state.view = button.dataset.adminView;
    if (button.dataset.classId) state.activeClassId = button.dataset.classId;
    await renderAdmin();
  }));
  document.querySelectorAll('[data-student-view]').forEach((button) => button.addEventListener('click', () => showStudentView(button.dataset.studentView)));
}

/* Two of the student screens need their own fetch. Opening the board is also what
   clears its badge: marking each thread read separately would leave a count that
   never quite reaches zero. */
async function showStudentView(view) {
  // Same reasoning as the sidebar: the nav item goes to the shelf.
  if (view === 'courses') { state.course = null; state.lessonId = null; }
  if (view === 'sraith') state.sraithSlug = null;
  state.view = view;
  try {
    if (view === 'courses' && !state.course) await loadCourses();
    // Asked for afresh each visit: which times are left changes as others book.
    if (view === 'mockoral') state.mockOral = await api('/api/mock-oral');
    if (view === 'community') {
      const params = new URLSearchParams();
      if (state.boardSort === 'top') params.set('sort', 'top');
      if (state.boardCategoryId) params.set('categoryId', state.boardCategoryId);
      state.community = await api(`/api/student/community${params.toString() ? `?${params}` : ''}`);
      if (state.studentData.communityUnread) {
        await api('/api/student/community/read', { method: 'POST' });
        state.studentData.communityUnread = 0;
      }
    }
  } catch (error) { showToast(error.message, 'error'); }
  renderStudent();
}

async function loadAdmin() {
  const bootstrap = await api('/api/admin/bootstrap');
  state.classes = bootstrap.classes;
  state.liveRoom = Boolean(bootstrap.liveRoom);
  // Which drafts Claude writes. Null when the server did not say, which the
  // screens take as everything on, the way they behaved before the switches.
  state.drafting = bootstrap.drafting && typeof bootstrap.drafting === 'object' ? bootstrap.drafting : null;
  state.activeClassId ||= state.classes[0]?.id || null;
  state.view ||= state.activeClassId ? 'tracker' : 'people';
  await renderAdmin();
}

async function renderAdmin() {
  let content = '';
  let title = 'Administration';
  try {
    if (state.view === 'tracker') {
      if (!state.activeClassId) { state.view = 'people'; return renderAdmin(); }
      [state.tracker, state.engagement] = await Promise.all([
        api(`/api/admin/tracker/${state.activeClassId}`),
        api(`/api/admin/engagement/${state.activeClassId}`).catch(() => null),
      ]);
      title = 'Weekly tracker'; content = adminTrackerView();
    } else if (state.view === 'people') {
      [state.classes, state.students, state.settings] = await Promise.all([api('/api/admin/classes'), api('/api/admin/students'), api('/api/settings')]);
      title = 'Classes & students'; content = peopleView();
    } else if (state.view === 'assignments') {
      const query = state.showArchived ? '?includeArchived=true' : '';
      /* The mock oral days ride along. They are an extra on this screen, so a
         failure there leaves the calendar standing without them. */
      [state.assignments, state.teachingWeeks, state.classes, state.classDates, state.mockOrals] = await Promise.all([
        api(`/api/admin/assignments${query}`),
        api('/api/admin/teaching-weeks'),
        api('/api/admin/classes'),
        api('/api/admin/class-dates'),
        api('/api/mock-oral/admin').catch(() => null),
      ]);
      title = 'Calendar'; content = assignmentsView();
    } else if (state.view === 'checkins') {
      state.classes = await api('/api/admin/classes');
      state.checkinClassId ||= state.classes[0]?.id || null;
      state.teachingWeeks = state.checkinClassId ? await api(`/api/admin/teaching-weeks?classId=${state.checkinClassId}`) : [];
      title = 'Weekly check-ins'; content = checkinsView();
    } else if (state.view === 'plans') {
      if (state.planCourseId) {
        const [plan, topics] = await Promise.all([
          api(`/api/admin/plans/${state.planCourseId}`).catch(() => null),
          api(`/api/admin/plans/${state.planCourseId}/topics`).catch(() => null),
        ]);
        state.plan = plan;
        state.planTopics = topics;
        // A plan removed in another tab leaves the picker rather than an error.
        if (!state.plan) state.planCourseId = null;
      }
      if (!state.planCourseId) state.plans = await api('/api/admin/plans');
      title = 'Plans'; content = state.planCourseId ? planView() : plansView();
    } else if (state.view === 'courses') {
      state.classes = await api('/api/admin/classes');
      if (state.course) { title = 'Courses'; content = coursePage(); }
      else { await loadCourses(); title = 'Courses'; content = coursesView(); }
    } else if (state.view === 'community') {
      state.classes = await api('/api/admin/classes');
      state.communityClassId ||= state.activeClassId || state.classes[0]?.id || null;
      state.community = state.communityClassId ? await api(`/api/admin/community/${state.communityClassId}`) : null;
      title = 'Community'; content = communityView();
    } else if (state.view === 'live') {
      title = 'Live classroom'; content = liveAdminView();
    } else if (state.view === 'sraith') {
      title = 'Sraith Pictiúr'; content = sraithView();
    } else if (state.view === 'mockorals') {
      state.mockOrals = await api('/api/mock-oral/admin');
      state.mockOralDay = null;
      if (state.mockOralDayId) {
        // A day deleted in another tab leaves the list rather than an error.
        state.mockOralDay = await api(`/api/mock-oral/admin/days/${state.mockOralDayId}`).catch(() => null);
        if (!state.mockOralDay) state.mockOralDayId = null;
      }
      title = 'Mock orals'; content = state.mockOralDay ? mockOralDayView() : mockOralsView();
    } else if (state.view === 'admins') {
      /* Guarded on the server as well: the navigation item being hidden is a
         courtesy, not the control. */
      state.admins = await api('/api/admin/admins');
      title = 'Administrators'; content = adminsView();
    } else if (state.view === 'attendance') {
      state.classes = await api('/api/admin/classes');
      title = 'Attendance upload'; content = attendanceView();
    } else if (state.view === 'reminders' || state.view === 'ai') {
      state.settings = await api('/api/settings');
      title = state.view === 'reminders' ? 'Email reminders' : 'Feedback drafting';
      content = state.view === 'reminders' ? remindersView() : aiSettingsView();
    }
    shell({ nav: adminNav(), content, title, roleLabel: 'Administrator' });
    bindAdminView();
    if (state.view === 'sraith') bindSraith(); else srStop();
    if (state.view === 'courses') bindCourse();
    if (state.view === 'plans') bindPlans();
    if (state.view === 'mockorals') bindMockOrals();
  } catch (error) {
    showToast(error.message, 'error');
    if (error.status === 401) renderAuth('login');
  }
}

function pageHeader(kicker, title, subtitle, actions = '') {
  return `<div class="page-header"><div><div class="page-kicker">${escapeHtml(kicker)}</div><h1 class="page-title">${escapeHtml(title)}</h1><p class="page-subtitle">${escapeHtml(subtitle)}</p></div><div class="actions">${actions}</div></div>`;
}

function trackerMaps() {
  const attendance = new Map(state.tracker.attendance.map((row) => [`${row.student_id}:${row.week_id}`, row]));
  const checkins = new Map(state.tracker.checkins.map((row) => [`${row.student_id}:${row.week_id}`, row]));
  const homework = new Map(state.tracker.homework.map((row) => [`${row.student_id}:${row.assignment_id}`, row]));
  // A week can carry more than one assignment. Keeping a list rather than a single
  // value stops the second one disappearing from the tracker entirely.
  const assignmentsByWeek = new Map();
  state.tracker.assignments.forEach((assignment) => {
    if (!assignment.week_id) return;
    assignmentsByWeek.set(assignment.week_id, [...(assignmentsByWeek.get(assignment.week_id) || []), assignment]);
  });
  return { attendance, checkins, homework, assignmentsByWeek };
}

const ADMIN_ICON = { checkin: 'talk', homework: 'book' };

function adminTrackerState(type, record, deadline, assignment = null, week = null) {
  // Work handed in after a soft deadline is marked so it can be seen at a glance.
  if (type === 'homework' && record?.submitted_late && record.status !== 'draft') {
    return record.status === 'returned'
      ? { tone: 'green', icon: 'book', label: 'Returned', hint: 'Handed in late' }
      : { tone: 'orange', icon: 'book', label: 'To review, late', hint: 'Handed in after the deadline' };
  }
  if (type === 'attendance') return attendanceState(record);
  const icon = ADMIN_ICON[type];
  const noun = type === 'homework' ? 'Homework' : 'Check-in';
  if (record?.status === 'returned') return { tone: 'green', icon, label: 'Returned', hint: `${noun} feedback has been returned to the student` };
  if (record?.status === 'submitted') {
    return record.feedback_state === 'ai_drafted'
      ? { tone: 'orange', icon, label: 'Draft ready', hint: `${noun} submitted. An AI draft is ready for you to edit and return.`, attention: true }
      : { tone: 'orange', icon, label: 'To review', hint: `${noun} submitted and waiting for your reply`, attention: true };
  }
  if (assignment && !assignmentClosed(assignment)) {
    return Date.now() > effectiveDeadline(assignment)
      ? { tone: 'grey', icon, label: 'Open, late', hint: 'Past the deadline but still accepting submissions' }
      : { tone: 'grey', icon, label: 'Open', hint: `${noun} open and not submitted yet` };
  }
  if (week && week.checkin_enabled === false) return { tone: 'grey', icon, label: 'Off', hint: 'No check-in was set for this week' };
  if (week && week.checkin_hard_deadline === false && Date.now() > new Date(deadline).getTime()) {
    return { tone: 'grey', icon, label: 'Open, late', hint: 'Past the deadline but still accepting check-ins' };
  }
  if (Date.now() > new Date(deadline).getTime()) return { tone: 'red', icon: 'x', label: 'Missed', hint: `The deadline passed with no ${noun.toLowerCase()}` };
  return { tone: 'grey', icon, label: 'Open', hint: `${noun} open and not submitted yet` };
}

function adminTrackerView() {
  const t = state.tracker;
  const maps = trackerMaps();
  const submittedCheckins = t.checkins.filter((row) => row.status === 'submitted').length;
  const submittedHomework = t.homework.filter((row) => row.status === 'submitted').length;
  const liveCount = t.attendance.filter((row) => row.status === 'live').length;
  const thisMonday = toZonedInput(new Date()).slice(0, 10);
  /* A coming week shows once homework filed in it is open: homework sits in the
     week of its deadline, and one set early and due a fortnight out is being
     handed in long before its week arrives. */
  const openedWeeks = new Set(t.assignments.filter((a) => a.week_id && new Date(a.visible_at) <= new Date()).map((a) => a.week_id));
  const weeks = t.weeks.filter((week) => String(week.week_start).slice(0, 10) <= thisMonday || new Date(week.checkin_release_at) <= new Date() || openedWeeks.has(week.id));
  const currentWeekId = weeks.findLast((week) => String(week.week_start).slice(0, 10) <= thisMonday)?.id || weeks.at(-1)?.id;
  const toReview = submittedCheckins + submittedHomework;
  return `
    ${pageHeader('Class workspace', t.class.label, `A separate weekly tracker for this class. Times shown in ${escapeHtml(classTimezone())}.`, `<button class="btn" id="open-attendance">Upload attendance</button><button class="btn primary" id="review-all" ${toReview ? '' : 'disabled'} title="Open every unmarked check-in and homework in one queue. Arrow keys move through it, Enter sends.">Review all unmarked (${toReview})</button><button class="btn" id="new-assignment">Assign homework</button>`)}
    <div class="stats">
      <div class="stat"><div class="stat-label">Students</div><div class="stat-value">${t.students.length}</div><div class="stat-note">Active in this class</div></div>
      <div class="stat ${submittedCheckins ? 'warning' : ''}"><div class="stat-label">Check-ins to review</div><div class="stat-value">${submittedCheckins}</div><div class="stat-note">Ready for teacher review</div></div>
      <div class="stat ${submittedHomework ? 'warning' : ''}"><div class="stat-label">Homework to review</div><div class="stat-value">${submittedHomework}</div><div class="stat-note">Awaiting teacher feedback</div></div>
      <div class="stat accent"><div class="stat-label">Live attendance records</div><div class="stat-value">${liveCount}</div><div class="stat-note">Across visible weeks</div></div>
    </div>
    ${engagementPanel()}
    <div class="card toolbar">
      <div class="toolbar-group"><div class="search-box"><span>⌕</span><input id="tracker-search" placeholder="Search students" value="${escapeHtml(state.trackerSearch || '')}"></div>
        <button class="filter-chip ${state.filter === 'all' ? 'active' : ''}" data-filter="all">All</button><button class="filter-chip ${state.filter === 'attention' ? 'active' : ''}" data-filter="attention">Needs review${toReview ? ` (${toReview})` : ''}</button><button class="filter-chip ${state.filter === 'missing' ? 'active' : ''}" data-filter="missing">Missing</button>
      </div><div class="toolbar-group"><span class="empty-note hidden" id="tracker-empty-note"></span><button class="btn small" id="jump-latest">Jump to latest week →</button></div>
    </div>
    <section class="card tracker-card">
      <div class="tracker-scroll" id="tracker-scroll"><table class="tracker-table">
        <thead><tr><th class="student-head">Student</th>${weeks.map((week) => weekHeadCell(week, maps, currentWeekId)).join('')}</tr></thead>
        <tbody id="tracker-body">${t.students.map((student) => adminStudentRow(student, weeks, maps, currentWeekId)).join('')}</tbody>
      </table></div>
      ${trackerLegend()}
    </section>`;
}

/* Column headings. The three per-week actions are labelled with their own icon
   rather than a repeated block of uppercase words: the same camera, speech and
   book glyphs appear in the cells below and are explained in the legend, so the
   header stays readable across a dozen columns instead of becoming noise. */
function weekHeadCell(week, maps, currentWeekId) {
  const assignments = maps.assignmentsByWeek.get(week.id) || [];
  const columns = [
    { icon: 'camera', label: 'Attendance' },
    { icon: 'talk', label: 'Check-in' },
    ...assignments.map((assignment) => ({ icon: 'book', label: assignment.title })),
  ];
  const isCurrent = week.id === currentWeekId;
  return `<th class="week-head ${isCurrent ? 'is-current' : ''}" scope="col">
    <div class="week-head-inner">
      <div class="week-name" title="Week beginning ${escapeHtml(fmtDate(`${String(week.week_start).slice(0, 10)}T12:00:00Z`, { timeZone: 'UTC' }))}">${fmtWeek(week.week_start)}${isCurrent ? '<span class="week-now">Now</span>' : ''}</div>
      <div class="week-due">Check-in due ${escapeHtml(fmtDate(week.checkin_due_at, { time: true, weekday: true, dateStyle: 'short' }))}</div>
    </div>
    <div class="week-cols" style="--cols:${columns.length}">
      ${columns.map((column) => `<span class="week-col" title="${escapeHtml(column.label)}" aria-label="${escapeHtml(column.label)}">${svg[column.icon]}</span>`).join('')}
    </div>
  </th>`;
}

function legendKey(tone, icon, label) {
  return `<span class="legend-item"><span class="legend-icon ${tone}">${svg[icon]}</span>${escapeHtml(label)}</span>`;
}

function trackerLegend(role = 'admin') {
  const states = role === 'admin'
    ? [['grey', 'book', 'Open'], ['orange', 'book', 'Needs your review'], ['green', 'book', 'Returned'], ['red', 'x', 'Missed or absent']]
    : [['grey', 'book', 'To do'], ['green', 'book', 'Submitted or returned'], ['red', 'x', 'Missed or absent']];
  return `<div class="legend">
    <div class="legend-group"><span class="legend-title">Columns</span>
      ${legendKey('plain', 'camera', 'Attendance')}${legendKey('plain', 'talk', 'Check-in')}${legendKey('plain', 'book', 'Homework')}
    </div>
    <div class="legend-group"><span class="legend-title">Status</span>
      ${states.map(([tone, icon, label]) => legendKey(tone, icon, label)).join('')}
    </div>
  </div>`;
}

/* How the class is actually going: how many are still on it, and how much of the
   work that was genuinely due has come in. Both figures ignore weeks that were
   switched off and people who have left, because counting either would flatter
   the number into meaning nothing. */
function engagementPanel() {
  const data = state.engagement;
  if (!data) return '';
  const { people, expected, retention, completion, withdrawals } = data;
  const bar = (value, tone) => `<div class="meter"><span class="${tone}" style="width:${Math.max(0, Math.min(100, value || 0))}%"></span></div>`;

  return `<section class="card engagement">
    <div class="card-header"><div><h2>How the class is going</h2><p>Weeks you switched off and students who have withdrawn are left out of both figures.</p></div></div>
    <div class="card-body engagement-grid">
      <div class="engagement-stat">
        <div class="engagement-value">${retention === null ? '—' : `${retention}%`}</div>
        <div class="engagement-label">Still on the course</div>
        ${bar(retention, retention !== null && retention >= 80 ? 'good' : 'warn')}
        <div class="engagement-note">${people.active} of ${people.total} student${people.total === 1 ? '' : 's'}${people.withdrawn ? ` · ${people.withdrawn} withdrawn` : ''}</div>
      </div>
      <div class="engagement-stat">
        <div class="engagement-value">${completion === null ? '—' : `${completion}%`}</div>
        <div class="engagement-label">Work submitted</div>
        ${bar(completion, completion !== null && completion >= 70 ? 'good' : 'warn')}
        <div class="engagement-note">${expected.submitted} of ${expected.expected} due so far · ${expected.checkins_due} check-in${expected.checkins_due === 1 ? '' : 's'} and ${expected.assignments_due} assignment${expected.assignments_due === 1 ? '' : 's'} released</div>
      </div>
      ${itemBreakdown(data)}
      ${withdrawals.length ? `<div class="engagement-stat wide">
        <div class="engagement-label">Withdrawals</div>
        <ul class="withdrawal-list">${withdrawals.slice(0, 5).map((row) => `<li>
          <button class="text-link" data-open-student="${row.student_id}">${escapeHtml(row.name)}</button>
          <span>${escapeHtml(row.reason)}</span>
          <small>${escapeHtml(fmtDate(row.submitted_at, { dateStyle: 'medium' }))}</small>
        </li>`).join('')}</ul>
        ${withdrawals.length > 5 ? `<div class="engagement-note">and ${withdrawals.length - 5} more</div>` : ''}
      </div>` : ''}
    </div>
  </section>`;
}

/* The headline figure averages the whole term, so a week where half the class
   vanished disappears into it. This answers the narrower question instead: of
   this one check-in, or this one assignment, who actually did it. */
function itemBreakdown(data) {
  const items = data.items || [];
  if (!items.length) return '';
  const key = (item) => `${item.kind}:${item.id}`;
  const chosen = items.find((item) => key(item) === state.engagementItem) || items[0];
  const tone = chosen.rate !== null && chosen.rate >= 70 ? 'good' : 'warn';
  const outstanding = chosen.missing || [];

  return `<div class="engagement-stat wide breakdown">
    <div class="breakdown-head">
      <div class="engagement-label">One check-in or assignment at a time</div>
      <select id="engagement-item" aria-label="Choose a check-in or assignment">
        ${items.map((item) => `<option value="${key(item)}"${key(item) === key(chosen) ? ' selected' : ''}>${escapeHtml(itemName(item))}</option>`).join('')}
      </select>
    </div>
    <div class="breakdown-body">
      <div class="breakdown-figure">
        <div class="engagement-value">${chosen.rate === null ? '—' : `${chosen.rate}%`}</div>
        <div class="engagement-note">${chosen.submitted} of ${chosen.expected} submitted${chosen.dueAt ? ` · due ${escapeHtml(fmtDate(chosen.dueAt, { time: true }))}` : ''}</div>
        <div class="meter"><span class="${tone}" style="width:${Math.max(0, Math.min(100, chosen.rate || 0))}%"></span></div>
      </div>
      <div class="breakdown-missing">
        ${outstanding.length
          ? `<div class="engagement-label">Still to submit (${outstanding.length})</div>
             <div class="missing-names">${outstanding.map((person) => `<button class="text-link" data-open-student="${person.id}">${escapeHtml(person.name)}</button>`).join('')}</div>`
          : '<div class="all-in">Everyone has submitted this one.</div>'}
      </div>
    </div>
  </div>`;
}

function itemName(item) {
  if (item.kind === 'homework') return `Homework · ${item.label}`;
  const week = fmtWeek(item.weekStart);
  return `Check-in · week of ${week}${item.label ? ` (${item.label})` : ''}`;
}

function adminStudentRow(student, weeks, maps, currentWeekId) {
  const hasAttention = weeks.some((week) => {
    const assignments = maps.assignmentsByWeek.get(week.id) || [];
    return maps.checkins.get(`${student.id}:${week.id}`)?.status === 'submitted' ||
      assignments.some((assignment) => maps.homework.get(`${student.id}:${assignment.id}`)?.status === 'submitted');
  });
  const hasMissing = weeks.some((week) => {
    const assignments = maps.assignmentsByWeek.get(week.id) || [];
    return (Date.now() > new Date(week.checkin_due_at).getTime() && !maps.checkins.get(`${student.id}:${week.id}`)) ||
      assignments.some((assignment) => assignmentClosed(assignment) && !maps.homework.get(`${student.id}:${assignment.id}`));
  });
  return `<tr class="${student.withdrawn_at ? 'is-withdrawn' : ''}" data-name="${escapeHtml(`${student.name} ${student.email}`.toLowerCase())}" data-attention="${hasAttention && !student.withdrawn_at}" data-missing="${hasMissing && !student.withdrawn_at}">
    <th class="student-column ${student.withdrawn_at ? 'has-withdrawn' : ''}" scope="row"><button class="student-cell" data-open-student="${student.id}" title="Open ${escapeHtml(student.name)}'s profile and notes"><div class="student-avatar">${initials(student.name)}</div><div><div class="student-name">${escapeHtml(student.name)}${student.withdrawn_at ? '<span class="pill red">Withdrawn</span>' : ''}</div><div class="student-email">${student.withdrawn_at ? escapeHtml(`Left ${fmtDate(student.withdrawn_at, { dateStyle: 'medium' })}`) : escapeHtml(student.email)}</div></div><span class="student-cell-go">${svg.note}</span></button></th>
    ${weeks.map((week) => {
      const assignments = maps.assignmentsByWeek.get(week.id) || [];
      const cells = [
        { state: adminTrackerState('attendance', maps.attendance.get(`${student.id}:${week.id}`)), type: 'attendance', extra: '' },
        { state: adminTrackerState('checkin', maps.checkins.get(`${student.id}:${week.id}`), week.checkin_due_at, null, week), type: 'checkin', extra: '' },
        ...assignments.map((assignment) => ({
          state: adminTrackerState('homework', maps.homework.get(`${student.id}:${assignment.id}`), assignment.reopened_until || assignment.deadline_at, assignment),
          type: 'homework',
          extra: ` data-assignment-id="${assignment.id}"`,
        })),
      ];
      return `<td class="week-data ${week.id === currentWeekId ? 'is-current' : ''}"><div class="wk-cell" style="--cols:${cells.length}">
        ${cells.map((cell) => `<button class="wk-action ${cell.state.attention ? 'needs-review' : ''}" data-review-type="${cell.type}" data-student-id="${student.id}" data-week-id="${week.id}"${cell.extra} aria-label="${escapeHtml(`${student.name}, week of ${fmtWeek(week.week_start)}: ${cell.state.hint || cell.state.label}`)}">${statusIcon(cell.state)}</button>`).join('')}
      </div></td>`;
    }).join('')}</tr>`;
}

function peopleView() {
  return `
    ${pageHeader('Administration', 'Classes and students', 'Create class groups, invite students and manage access.', `<button class="btn" id="add-class">Add class</button><button class="btn" id="add-student">Add student</button><button class="btn" id="import-phones">Add phone numbers</button><button class="btn" id="export-addresses">Export contacts</button><button class="btn primary" id="import-students">Upload students</button>`)}
    ${emailModeBanner()}
    <div class="tabs"><button class="tab active" data-people-tab="classes">Classes</button><button class="tab" data-people-tab="students">Students</button></div>
    <section id="classes-tab"><div class="class-grid">${state.classes.map((klass) => `
      <article class="card class-card"><div class="card-actions"><div><h3>${escapeHtml(classLabel(klass))}</h3><p>Separate tracker, attendance and homework.</p></div><button class="btn small" data-open-class="${klass.id}">Open tracker</button></div>
      <div class="mini-stats"><span class="mini-stat">${klass.student_count || 0} students</span><span class="mini-stat">${escapeHtml(klass.timezone)}</span><span class="mini-stat ${klass.join_url ? 'good' : ''}">${klass.join_url ? 'Class link set' : 'No class link'}</span><span class="mini-stat">${klass.has_community === false ? 'No board' : 'Has a board'}</span></div>
      <div class="actions stack-top"><button class="btn small" data-class-link="${klass.id}">${svg.settings || svg.video} Class setup</button><button class="btn small danger" data-delete-class="${klass.id}">Delete class</button></div></article>`).join('') || '<div class="empty-state"><h3>No classes yet</h3><p>Add your first class to begin.</p></div>'}</div></section>
    <section id="students-tab" class="hidden"><div class="card table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Email</th><th>Current class</th><th>Login</th><th></th></tr></thead><tbody>
      ${state.students.map((student) => `<tr><td><button class="text-link strong-link" data-open-student="${student.id}">${escapeHtml(student.name)}</button></td><td>${escapeHtml(student.email)}</td><td><select class="select" data-student-class="${student.id}"><option value="" ${student.class_id ? '' : 'selected'}>Not in a class</option>${state.classes.map((klass) => `<option value="${klass.id}" ${student.class_id === klass.id ? 'selected' : ''}>${escapeHtml(classLabel(klass))}</option>`).join('')}</select></td><td>${student.last_login_at ? `<span class="pill green">Last login ${fmtDate(student.last_login_at)}</span>` : '<span class="pill orange">Invite pending</span>'}</td><td><div class="row-actions"><button class="btn small" data-open-student="${student.id}">${svg.note} Notes</button><button class="btn small" data-resend="${student.id}">Resend invite</button><button class="btn small" data-reset-student="${student.id}">Reset password</button><button class="btn small danger" data-remove-student="${student.id}">Remove</button></div></td></tr>`).join('')}
    </tbody></table></div></section>`;
}

/* Homework is planned week by week, so the default view is a calendar rather than
   a list. Teaching weeks are drawn in behind the deadlines, which means a week with
   no homework reads as a deliberate gap rather than as missing data. */
/* Console mode is the silent failure: accounts get created, invitations get
   "sent", and nothing arrives. Say so on the screen where students are added. */
function emailModeBanner() {
  if (state.settings?.email?.provider && state.settings.email.provider !== 'console') return '';
  return `<div class="notice warning">
    <strong>Invitation emails are not being delivered.</strong>
    <span>Email is in test mode, so new students are created but never receive their login. Set up SMTP or the GoHighLevel webhook under Email reminders, send a test email, then add or re-invite your students.</span>
    <button class="btn small" data-admin-view="reminders">Set up email</button>
  </div>`;
}

async function confirmDeleteClass(id) {
  let impact;
  try { impact = await api(`/api/admin/classes/${id}/impact`); }
  catch (error) { return showToast(error.message, 'error'); }

  const work = impact.checkins + impact.submissions;
  modal({
    title: `Delete “${impact.class.label}”?`,
    subtitle: 'This cannot be undone.',
    body: `
      <p class="muted small">Deleting a class removes its whole history. The students themselves are kept and simply end up without a class, but everything they did here goes.</p>
      <div class="detail-grid">
        <div class="detail"><small>Students enrolled</small><strong>${impact.students}</strong></div>
        <div class="detail"><small>Teaching weeks</small><strong>${impact.weeks}</strong></div>
        <div class="detail"><small>Assignments</small><strong>${impact.assignments}</strong></div>
        <div class="detail"><small>Attendance records</small><strong>${impact.attendance}</strong></div>
        <div class="detail"><small>Check-ins submitted</small><strong>${impact.checkins}</strong></div>
        <div class="detail"><small>Homework submitted</small><strong>${impact.submissions}</strong></div>
      </div>
      ${work ? `<div class="error-banner stack-top"><strong>${work} piece${work === 1 ? '' : 's'} of student work will be deleted permanently.</strong></div>` : '<p class="muted small stack-top">No student work has been submitted in this class, so it can be deleted cleanly.</p>'}`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn danger" id="confirm-delete-class">Delete${work ? ` and remove ${work} piece${work === 1 ? '' : 's'} of work` : ''}</button>`,
    onOpen() {
      document.getElementById('confirm-delete-class').addEventListener('click', async () => {
        try {
          await api(`/api/admin/classes/${id}?confirmWork=${work}`, { method: 'DELETE' });
          closeModal();
          if (state.activeClassId === id) state.activeClassId = null;
          state.view = 'people';
          await loadAdmin();
          showToast('Class deleted');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

/* Two different things, asked as one question.
   ------------------------------------------------------------------
   "Remove this student" means one of two things and they are not close: taking
   somebody off a register, and erasing them. Offering a single Delete button
   would make the second one the answer to both, which is how a person who simply
   changed class ends up with their year's work gone.

   So both are laid out side by side with what each one costs, and the reversible
   one is written first. The destructive one has to name the number of pieces of
   work it is about to destroy, and the server refuses it unless that number
   comes back matching — a count that has to be repeated cannot be clicked past.*/
/* "Nothing will be lost" has to be true when it is said.
   The count that gates the delete is submitted work — check-ins and homework —
   because that is what the account exists to collect. But a student can have
   written nothing in and still leave six posts on the board and a page of the
   teacher's own notes, and calling that a clean deletion would be a plain
   falsehood on the screen at the moment it matters most. So when there is no
   work but there is something else, it says what the something else is. */
function deleteWarning(work, impact, piece) {
  if (work) return `<div class="error-banner stack-top"><strong>${piece(work)} of student work will be deleted permanently.</strong></div>`;
  const alsoLost = impact.posts + impact.comments + impact.notes + impact.attendance;
  if (!alsoLost) return '<p class="muted small stack-top">Nothing has been handed in and nothing else is recorded, so this account can be deleted cleanly.</p>';
  const parts = [];
  const board = impact.posts + impact.comments;
  if (board) parts.push(`${board} board post${board === 1 ? '' : 's'}`);
  if (impact.notes) parts.push(`${impact.notes} note${impact.notes === 1 ? '' : 's'} you wrote`);
  if (impact.attendance) parts.push(`${impact.attendance} attendance record${impact.attendance === 1 ? '' : 's'}`);
  const listed = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  return `<p class="muted small stack-top">No homework or check-ins were handed in, but ${listed} will be deleted too.</p>`;
}

async function confirmRemoveStudent(id) {
  let impact;
  try { impact = await api(`/api/admin/students/${id}/impact`); }
  catch (error) { return showToast(error.message, 'error'); }

  const student = impact.student;
  const work = impact.work;
  const piece = (count) => `${count} piece${count === 1 ? '' : 's'}`;

  modal({
    title: `Remove ${escapeHtml(student.name)}?`,
    subtitle: student.classLabel ? `Currently in ${escapeHtml(student.classLabel)}` : 'Not in a class at the moment',
    body: `
      <div class="remove-options">
        <div class="remove-option">
          <h4>Take them off the class</h4>
          <p class="muted small">Their account stays and everything they handed in is kept, so the tracker still shows the work they did. Use this when somebody has left the course or was put in the wrong group — you can put them in another class afterwards.</p>
          <button class="btn" id="remove-from-class" ${student.classId ? '' : 'disabled'}>
            ${student.classId ? `Take off ${escapeHtml(student.classLabel)}` : 'Not in a class'}
          </button>
        </div>
        <div class="remove-option danger">
          <h4>Delete the account</h4>
          <p class="muted small">Removes ${escapeHtml(student.name)} and everything belonging to them. They can no longer sign in, and nothing they submitted is recoverable.</p>
          <div class="detail-grid">
            <div class="detail"><small>Check-ins</small><strong>${impact.checkins}</strong></div>
            <div class="detail"><small>Homework</small><strong>${impact.submissions}</strong></div>
            <div class="detail"><small>Files uploaded</small><strong>${impact.files}</strong></div>
            <div class="detail"><small>Attendance</small><strong>${impact.attendance}</strong></div>
            <div class="detail"><small>Board posts</small><strong>${impact.posts + impact.comments}</strong></div>
            <div class="detail"><small>Your notes</small><strong>${impact.notes}</strong></div>
          </div>
          ${deleteWarning(work, impact, piece)}
          <button class="btn danger" id="delete-student">Delete permanently${work ? ` and lose ${piece(work)} of work` : ''}</button>
        </div>
      </div>`,
    footer: '<button class="btn" data-close-modal>Cancel</button>',
    onOpen() {
      const offClass = document.getElementById('remove-from-class');
      if (offClass && student.classId) {
        offClass.addEventListener('click', async () => {
          offClass.disabled = true;
          try {
            const result = await api(`/api/admin/students/${id}/remove-from-class`, {
              method: 'POST', body: { classId: student.classId },
            });
            closeModal();
            await loadAdmin();
            showToast(result.message || 'Taken off the class');
          } catch (error) {
            offClass.disabled = false;
            showToast(error.message, 'error');
          }
        });
      }

      const remove = document.getElementById('delete-student');
      remove.addEventListener('click', async () => {
        remove.disabled = true;
        try {
          await api(`/api/admin/students/${id}?confirmWork=${work}`, { method: 'DELETE' });
          closeModal();
          await loadAdmin();
          showToast(`${student.name} was deleted`);
        } catch (error) {
          remove.disabled = false;
          showToast(error.message, 'error');
        }
      });
    },
  });
}

function assignmentsView() {
  const classes = state.classes || [];
  const filter = state.assignmentClassId || '';
  const visible = state.assignments.filter((row) => !filter || row.class_id === filter);
  const archivedCount = visible.filter((row) => row.status === 'archived').length;

  const actions = `
    <button class="btn" id="calendar-subscribe">${svg.calendar} Add to calendar</button>
    <button class="btn" id="import-assignments">Import a spreadsheet</button>
    <button class="btn primary" id="create-assignment">Create assignment</button>`;

  return `
    ${pageHeader('Coursework', 'Calendar', 'Classes, check-ins and homework, week by week. Click a class for its link, a day to set homework, an assignment to edit it.', actions)}
    <div class="card toolbar">
      <div class="toolbar-group">
        <div class="view-switch">
          <button class="view-tab ${state.assignmentView !== 'list' ? 'active' : ''}" data-assignment-view="calendar">${svg.calendar} Calendar</button>
          <button class="view-tab ${state.assignmentView === 'list' ? 'active' : ''}" data-assignment-view="list">${svg.grid} List</button>
        </div>
        <select class="select" id="assignment-class-filter">
          <option value="">All classes</option>
          ${classes.map((klass) => `<option value="${klass.id}" ${filter === klass.id ? 'selected' : ''}>${escapeHtml(classLabel(klass))}</option>`).join('')}
        </select>
      </div>
      <div class="toolbar-group">
        <label class="toggle-row"><span class="toggle"><input id="show-archived" type="checkbox" ${state.showArchived ? 'checked' : ''}><span></span></span>Show archived${archivedCount ? ` (${archivedCount})` : ''}</label>
      </div>
    </div>
    ${state.assignmentView === 'list' ? assignmentListView(visible) : assignmentCalendarView(visible)}`;
}

/* One class, opened from the calendar.
   ------------------------------------------------------------------
   The thing somebody wants from a calendar entry at ten to seven is the link,
   so it is a button rather than a line of text to copy. The passcode is beside
   it because the link alone drops a student into a page asking for something
   nobody gave them.

   A cancelled week still opens, and says it is cancelled. Silently having no
   entry would leave somebody wondering whether they had the wrong week. */
function openAdminClassInfo(classId, at) {
  const sitting = (state.classDates || []).find((row) => row.classId === classId && row.at === at);
  if (!sitting) return showToast('That class could not be found.', 'error');

  const zone = sitting.timezone || 'Europe/Dublin';
  const when = new Date(sitting.at).toLocaleString('en-IE', {
    weekday: 'long', day: 'numeric', month: 'long',
    hour: '2-digit', minute: '2-digit', timeZone: zone,
  });
  const running = ['running', 'moved', 'extra'].includes(sitting.kind);
  const passcode = sitting.note ? passcodeOnly(sitting.note) : '';

  modal({
    title: sitting.classLabel.split(' | ')[0],
    subtitle: CLASS_KIND_LABEL[sitting.kind] || 'Class',
    body: `<div class="class-info">
      ${sitting.reason ? `<p>${escapeHtml(sitting.reason)}</p>` : ''}
      <dl class="class-info-rows">
        <div><dt>When</dt><dd>${escapeHtml(when)}</dd></div>
        <div><dt>Timezone</dt><dd>${escapeHtml(zone)}</dd></div>
        ${sitting.minutes ? `<div><dt>Length</dt><dd>${sitting.minutes} minutes</dd></div>` : ''}
        ${running && passcode ? `<div><dt>Passcode</dt><dd><code>${escapeHtml(passcode)}</code></dd></div>` : ''}
        ${running && !sitting.joinUrl ? '<div><dt>Link</dt><dd>No class link set</dd></div>' : ''}
      </dl>
    </div>`,
    footer: `${state.liveRoom ? '<button class="btn" id="open-teacher-console">Open teacher console</button>' : ''}<button class="btn" data-close-modal>Close</button>
      <button class="btn" id="class-info-setup">Class setup</button>
      ${running && sitting.joinUrl
        ? `<a class="btn primary" href="${escapeHtml(sitting.joinUrl)}" target="_blank" rel="noopener noreferrer">${svg.video} Open the class</a>`
        : ''}`,
    onOpen() {
      /* The live classroom's console, for this class, opened with a signed
         hand-off so the teacher is already identified there. */
      document.getElementById('open-teacher-console')?.addEventListener('click', async () => {
        closeModal();
        state.liveClassId = classId; state.liveTab = 'console'; state.view = 'live';
        await renderAdmin();
      });
      document.getElementById('class-info-setup').addEventListener('click', () => {
        closeModal();
        openClassSetupModal(classId);
      });
    },
  });
}

const CLASS_KIND_LABEL = {
  running: 'Class as usual',
  moved: 'Moved to this time',
  recorded: 'Pre-recorded this week',
  skipped: 'No class this week',
  extra: 'Extra class',
};

function assignmentCalendarView(assignments) {
  const cursor = state.assignmentMonth ? new Date(state.assignmentMonth) : new Date();
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const first = new Date(year, month, 1), days = new Date(year, month + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const today = zonedDateParts(new Date());
  const filter = state.assignmentClassId || '';

  // Which calendar days belong to a teaching week, and which of those weeks
  // already carry homework. Two classes can share the same dates, so each day
  // collects every week covering it rather than keeping only the last one.
  const weeks = (state.teachingWeeks || []).filter((week) => !filter || week.class_id === filter);
  /* Which days are teaching days, for the shading. The calendar used to also
     work out which weeks carried no homework and label them, back when this was
     the Homework tab and an empty week was the thing it was there to point out.
     It is a calendar of classes and check-ins now, and a chip on every quiet
     week was mostly telling somebody what they already knew. */
  const weekDays = new Map();
  weeks.forEach((week) => {
    const start = new Date(`${String(week.week_start).slice(0, 10)}T12:00:00Z`);
    for (let i = 0; i < 7; i += 1) {
      const day = new Date(start.getTime() + i * 86400000);
      if (day.getUTCFullYear() !== year || day.getUTCMonth() !== month) continue;
      const entry = weekDays.get(day.getUTCDate()) || { weeks: [] };
      entry.weeks.push(week);
      weekDays.set(day.getUTCDate(), entry);
    }
  });

  const events = new Map();
  const add = (day, html) => events.set(day, [...(events.get(day) || []), html]);

  /* Mock oral days, first on their day because they take the whole of it. A day
     kept to certain classes drops out when another class is being looked at. */
  (state.mockOrals?.days || [])
    .filter((day) => !filter || !day.classIds || day.classIds.includes(filter))
    .forEach((day) => {
      const [onYear, onMonth, onDay] = String(day.date).split('-').map(Number);
      if (onYear !== year || onMonth - 1 !== month) return;
      const status = day.past ? 'Finished' : day.bookingOpen ? 'Booking open' : day.booked ? 'Booking closed' : 'Not open yet';
      add(onDay, `<button class="calendar-event oral ${day.bookingOpen && !day.past ? '' : 'quiet'}" data-mock-oral-day="${day.id}"
        title="${escapeHtml(`${day.label}: ${day.booked} of ${day.capacity} places booked (${day.percent}%) with ${moPlural(day.examiners, 'examiner')}. ${status}.`)}">
        <span class="event-time">${day.booked} of ${day.capacity} booked</span>
        <span class="event-title">${escapeHtml(day.label)}</span>
      </button>`);
    });

  /* The classes themselves, which is what somebody is usually looking for when
     they open a calendar. Drawn from the worked-out sittings, so a moved class
     sits at its new time and a cancelled one is struck through rather than
     quietly missing. */
  (state.classDates || [])
    .filter((sitting) => !filter || sitting.classId === filter)
    .forEach((sitting) => {
      const when = zonedDateParts(sitting.at, sitting.timezone);
      if (when.year !== year || when.month !== month) return;
      const off = sitting.kind === 'skipped';
      const label = sitting.kind === 'extra' ? (sitting.label || 'Extra class') : sitting.classLabel.split(' | ')[0];
      add(when.day, `<button class="calendar-event klass ${sitting.kind}" data-class-sitting="${escapeHtml(sitting.at)}" data-class-id="${sitting.classId}"
        title="${escapeHtml(`${sitting.classLabel} — ${CLASS_KIND_LABEL[sitting.kind] || sitting.kind}`)}">
        <span class="event-time">${off ? '' : escapeHtml(fmtDate(sitting.at, { time: true, timeOnly: true }))}</span>
        <span class="event-title">${escapeHtml(label)}</span>
      </button>`);
    });

  /* Check-ins, which close on a day of their own and were invisible here: the
     week was shaded but the deadline that matters was not on it anywhere. */
  weeks.filter((week) => week.checkin_enabled !== false).forEach((week) => {
    const when = zonedDateParts(week.checkin_due_at);
    if (when.year !== year || when.month !== month) return;
    /* Named by class. Three groups can have a check-in closing at the same
       minute, and three identical chips on one day say nothing about which is
       which. */
    const whose = String(week.classLabel || '').split(' | ')[0];
    add(when.day, `<button class="calendar-event checkin" data-week-checkin="${week.id}"
      title="${escapeHtml(`${whose}: check-in closes ${fmtDate(week.checkin_due_at, { time: true, weekday: true, dateStyle: 'short' })}`)}">
      <span class="event-time">${escapeHtml(fmtDate(week.checkin_due_at, { time: true, timeOnly: true }))}</span>
      <span class="event-title">Check-in${filter ? '' : `: ${escapeHtml(whose)}`}</span>
    </button>`);
  });

  assignments.forEach((assignment) => {
    // In the assignment's own class zone, not whichever class was last opened.
    const when = zonedDateParts(assignment.reopened_until || assignment.deadline_at, assignment.timezone || classTimezone());
    if (when.year !== year || when.month !== month) return;
    const closed = assignmentClosed(assignment);
    const tone = assignment.status === 'archived' ? 'archived' : closed ? 'closed' : 'open';
    const draggable = assignment.status !== 'archived';
    add(when.day, `<button class="calendar-event assignment ${tone}" data-edit-assignment="${assignment.id}" ${draggable ? `draggable="true" data-drag-assignment="${assignment.id}"` : ''} title="${escapeHtml(`${assignment.title} — due ${fmtDate(assignment.reopened_until || assignment.deadline_at, { time: true, weekday: true, dateStyle: 'short' })}${draggable ? '. Drag to another day to move it.' : ''}`)}">
      <span class="event-time">${escapeHtml(fmtDate(assignment.reopened_until || assignment.deadline_at, { time: true, timeOnly: true }))}</span>
      <span class="event-title">${escapeHtml(assignment.title)}</span>
    </button>`);
  });

  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push('<div class="calendar-day is-empty"></div>');
  for (let day = 1; day <= days; day += 1) {
    const teaching = weekDays.get(day);
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const isToday = today.year === year && today.month === month && today.day === day;
    cells.push(`<div class="calendar-day ${isToday ? 'is-today' : ''} ${teaching ? 'is-teaching' : ''}" data-drop-on="${iso}">
      <div class="calendar-day-head"><span class="calendar-number">${day}</span>
        <button class="day-add" data-add-on="${iso}" title="Set homework due ${escapeHtml(fmtDate(`${iso}T12:00:00Z`, { timeZone: 'UTC' }))}" aria-label="Set homework due on ${day}">+</button>
      </div>
      ${(events.get(day) || []).join('')}
    </div>`);
  }


  return `<section class="card calendar assignment-calendar">
    <div class="calendar-head">
      <h2>${new Intl.DateTimeFormat('en-IE', { month: 'long', year: 'numeric' }).format(first)}</h2>
      <div class="calendar-nav"><button class="btn small" data-assignment-step="-1" aria-label="Previous month">←</button><button class="btn small" data-assignment-step="0">Today</button><button class="btn small" data-assignment-step="1" aria-label="Next month">→</button></div>
    </div>
    <div class="calendar-grid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day) => `<div class="calendar-name">${day}</div>`).join('')}${cells.join('')}</div>
    <div class="legend">
      <div class="legend-group"><span class="legend-title">Deadlines</span>
        <span class="legend-item"><span class="legend-swatch open"></span>Open</span>
        <span class="legend-item"><span class="legend-swatch closed"></span>Closed</span>
        <span class="legend-item"><span class="legend-swatch archived"></span>Archived</span>
      </div>
      <div class="legend-group"><span class="legend-title">Weeks</span>
        <span class="legend-item"><span class="legend-swatch teaching"></span>Teaching week</span>
      </div>
      ${(state.mockOrals?.days || []).length ? `<div class="legend-group"><span class="legend-title">Mock orals</span>
        <span class="legend-item"><span class="legend-swatch oral"></span>Mock oral day</span>
      </div>` : ''}
    </div>
  </section>`;
}

function assignmentListView(assignments) {
  if (!assignments.length) return '<div class="empty-state"><h3>No homework yet</h3><p>Create the first assignment, or click a day on the calendar.</p></div>';
  return `<div class="assignment-grid">${assignments.map((assignment) => {
    const archived = assignment.status === 'archived';
    const closed = assignmentClosed(assignment);
    return `<article class="card assignment-card ${archived ? 'is-archived' : ''}">
      <div class="card-actions"><div><h3>${escapeHtml(assignment.title)}${archived ? '<span class="pill">Archived</span>' : ''}</h3><p>${escapeHtml(assignment.classLabel || '')}</p></div>
      <span class="pill ${archived ? '' : closed ? 'red' : 'green'}">${escapeHtml(fmtDate(assignment.reopened_until || assignment.deadline_at, { time: true, weekday: true, dateStyle: 'short' }))}</span></div>
      <div class="mini-stats"><span class="mini-stat">${assignment.questions?.length || 0} questions</span><span class="mini-stat">${assignment.resources?.length || 0} files</span><span class="mini-stat">${assignment.hard_deadline ? 'Hard deadline' : 'Open submissions'}</span></div>
      <div class="actions stack-top">
        <button class="btn small" data-edit-assignment="${assignment.id}">${svg.edit} Edit</button>
        ${assignment.hard_deadline && !archived ? `<button class="btn small" data-reopen-assignment="${assignment.id}">Reopen</button>` : ''}
        <a class="btn small" href="/api/admin/assignments/${assignment.id}/calendar.ics" download>${svg.calendar} .ics</a>
        <button class="btn small" data-archive-assignment="${assignment.id}" data-archived="${archived}">${archived ? 'Restore' : 'Archive'}</button>
        <button class="btn small danger" data-delete-assignment="${assignment.id}">Delete</button>
      </div>
    </article>`;
  }).join('')}</div>`;
}

/* Weekly check-ins are not automatic in the sense of unstoppable: every week has
   its own switch, its own opening and closing time, and its own choice of hard or
   soft deadline. Christmas week just gets turned off. */
/* Dates a class is unlikely to happen on.
   ------------------------------------------------------------------
   The check-in calendar draws these behind the weeks so that a run of check-ins
   is not scheduled across a fortnight when nobody is teaching. They are marks on
   a calendar and nothing more: nothing is switched off automatically, because a
   course that deliberately runs through a bank holiday is a normal thing and the
   portal should not overrule it.

   Two kinds, and the difference matters.

   PUBLIC HOLIDAYS are fixed in law and are stated here with confidence. Where
   one falls at a weekend the substitute day is the one that is actually taken
   off, so both are listed.

   SCHOOL HOLIDAYS are indicative. The Department publishes standardised breaks
   but individual schools vary within them, and the further out the year the more
   they move. Treat them as a prompt to check rather than as fact — they are
   plain data here precisely so they can be corrected in one place. */

const PUBLIC_HOLIDAYS = [
  // 2026
  { date: '2026-01-01', name: "New Year's Day" },
  { date: '2026-02-02', name: "St Brigid's Day" },
  { date: '2026-03-17', name: "St Patrick's Day" },
  { date: '2026-04-06', name: 'Easter Monday' },
  { date: '2026-05-04', name: 'May Bank Holiday' },
  { date: '2026-06-01', name: 'June Bank Holiday' },
  { date: '2026-08-03', name: 'August Bank Holiday' },
  { date: '2026-10-26', name: 'October Bank Holiday' },
  { date: '2026-12-25', name: 'Christmas Day' },
  { date: '2026-12-26', name: "St Stephen's Day" },
  // St Stephen's Day falls on a Saturday in 2026, so the Monday is the day off.
  { date: '2026-12-28', name: "St Stephen's Day (substitute)" },

  // 2027
  { date: '2027-01-01', name: "New Year's Day" },
  { date: '2027-02-01', name: "St Brigid's Day" },
  { date: '2027-03-17', name: "St Patrick's Day" },
  { date: '2027-03-29', name: 'Easter Monday' },
  { date: '2027-05-03', name: 'May Bank Holiday' },
  { date: '2027-06-07', name: 'June Bank Holiday' },
  { date: '2027-08-02', name: 'August Bank Holiday' },
  { date: '2027-10-25', name: 'October Bank Holiday' },
  { date: '2027-12-25', name: 'Christmas Day' },
  { date: '2027-12-26', name: "St Stephen's Day" },
  // Both fall at the weekend in 2027, so both are moved.
  { date: '2027-12-27', name: 'Christmas Day (substitute)' },
  { date: '2027-12-28', name: "St Stephen's Day (substitute)" },
];

/* Ranges are inclusive at both ends. Indicative, per the note above. */
const SCHOOL_HOLIDAYS = [
  { from: '2026-10-26', to: '2026-10-30', name: 'October mid-term' },
  { from: '2026-12-23', to: '2027-01-05', name: 'Christmas holidays' },
  { from: '2027-02-15', to: '2027-02-19', name: 'February mid-term' },
  { from: '2027-03-26', to: '2027-04-05', name: 'Easter holidays' },
  { from: '2027-06-01', to: '2027-06-11', name: 'State examinations' },
];

/** Every date in a range, as YYYY-MM-DD. */
function datesBetween(from, to) {
  const days = [];
  // Stepped in UTC so a summer-time boundary cannot skip or repeat a day.
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

/**
 * One lookup from date to whatever is on it.
 *
 * A date can carry both — the October mid-term contains the October bank
 * holiday — so the value is a list, and the public holiday is put first because
 * it is the one that is certain.
 */
function holidayIndex() {
  const index = new Map();
  const add = (date, entry) => {
    if (!index.has(date)) index.set(date, []);
    index.get(date).push(entry);
  };
  for (const holiday of PUBLIC_HOLIDAYS) {
    add(holiday.date, { kind: 'public', name: holiday.name });
  }
  for (const holiday of SCHOOL_HOLIDAYS) {
    for (const date of datesBetween(holiday.from, holiday.to)) {
      add(date, { kind: 'school', name: holiday.name });
    }
  }
  for (const entries of index.values()) {
    entries.sort((a, b) => (a.kind === 'public' ? -1 : 1) - (b.kind === 'public' ? -1 : 1));
  }
  return index;
}

/**
 * What falls in the week beginning on a given Monday.
 *
 * The check-in list is organised by week rather than by day, so this is what
 * lets a row say "October bank holiday" without the reader working out which
 * dates the week covers.
 */
function holidaysInWeek(weekStart) {
  const index = holidayIndex();
  const found = [];
  const seen = new Set();
  for (const date of datesBetween(weekStart, addDays(weekStart, 6))) {
    for (const entry of index.get(date) || []) {
      const key = `${entry.kind}:${entry.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ ...entry, date });
    }
  }
  return found;
}

function addDays(date, days) {
  const cursor = new Date(`${String(date).slice(0, 10)}T00:00:00Z`);
  cursor.setUTCDate(cursor.getUTCDate() + days);
  return cursor.toISOString().slice(0, 10);
}

function checkinsView() {
  const klass = state.classes.find((row) => row.id === state.checkinClassId);
  const weeks = state.teachingWeeks || [];
  const today = toZonedInput(new Date()).slice(0, 10);
  const upcoming = weeks.filter((week) => String(week.week_start).slice(0, 10) >= today).length;
  const off = weeks.filter((week) => week.checkin_enabled === false).length;

  return `${pageHeader('Weekly check-ins', 'Check-in schedule', `Every week has its own switch and its own deadline. Times in ${escapeHtml(classTimezone())}.`,
    `<button class="btn" id="checkin-bulk-off">Turn off selected</button><button class="btn" id="checkin-bulk-on">Turn on selected</button><button class="btn primary" id="checkin-schedule">Create check-ins</button>`)}
    <div class="card toolbar">
      <div class="toolbar-group">
        <select class="select" id="checkin-class">${state.classes.map((row) => `<option value="${row.id}" ${row.id === state.checkinClassId ? 'selected' : ''}>${escapeHtml(classLabel(row))}</option>`).join('')}</select>
        <span class="muted small">${weeks.length} weeks · ${upcoming} still to come · ${off} switched off</span>
      </div>
      <div class="toolbar-group">
        <div class="seg">
          <button class="seg-btn ${state.checkinView === 'calendar' ? '' : 'on'}" data-checkin-view="list">List</button>
          <button class="seg-btn ${state.checkinView === 'calendar' ? 'on' : ''}" data-checkin-view="calendar">Calendar</button>
        </div>
        <button class="btn small" id="checkin-select-none">Clear selection</button>
      </div>
    </div>
    ${state.checkinView === 'calendar' ? checkinCalendar(weeks, today) : `<section class="card table-wrap">
      <table class="data-table checkin-table">
        <thead><tr>
          <th class="pick"><input type="checkbox" id="checkin-select-all" aria-label="Select every week"></th>
          <th>Week</th><th>Check-in</th><th>Opens</th><th>Closes</th><th>Deadline</th><th>Note</th><th></th>
        </tr></thead>
        <tbody>${weeks.map((week) => checkinRow(week, today)).join('') || '<tr><td colspan="8"><div class="empty-state"><h3>No weeks yet</h3><p>Weeks are generated automatically once a class exists.</p></div></td></tr>'}</tbody>
      </table>
    </section>`}
    <p class="muted small stack-top">A <strong>soft</strong> deadline keeps accepting check-ins after it closes, and the tracker shows them as “Open, late” rather than missed. A <strong>hard</strong> deadline closes the form. Switching a week off means no check-in is expected at all, and the tracker shows “Off”.</p>`;
}

/* The term as a calendar.
   ------------------------------------------------------------------
   The list is where a check-in is edited, but it cannot answer the question
   this screen is really for: which weeks should be switched off. That is a
   question about the shape of a term — where the mid-terms fall, which Monday
   is a bank holiday — and a list of dates is the wrong shape to see it in.

   So the same weeks are drawn as months, with the bank holidays and the school
   breaks behind them. Nothing is switched off automatically; a course that
   deliberately runs through a bank holiday is a normal thing. */
function checkinCalendar(weeks, today) {
  if (!weeks.length) {
    return `<section class="card"><div class="empty-state"><h3>No weeks yet</h3>
      <p>Weeks are generated automatically once a class exists.</p></div></section>`;
  }

  const byWeekStart = new Map(weeks.map((week) => [String(week.week_start).slice(0, 10), week]));
  const marks = holidayIndex();

  // Every month the term touches, from its first week to its last.
  const first = String(weeks[0].week_start).slice(0, 10);
  const last = String(weeks[weeks.length - 1].week_start).slice(0, 10);
  const months = [];
  const cursor = new Date(`${first.slice(0, 7)}-01T00:00:00Z`);
  const end = new Date(`${last.slice(0, 7)}-01T00:00:00Z`);
  while (cursor <= end) {
    months.push({ year: cursor.getUTCFullYear(), month: cursor.getUTCMonth() + 1 });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return `<section class="cal-wrap">
    <div class="cal-key">
      <span><i class="k-on"></i> Check-in on</span>
      <span><i class="k-off"></i> Switched off</span>
      <span><i class="k-bank"></i> Bank holiday</span>
      <span><i class="k-school"></i> Likely school break</span>
    </div>
    <div class="cal-months">${months.map(({ year, month }) => {
      const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7; // Monday first.
      const cells = [
        ...Array.from({ length: lead }, () => '<div class="cal-cell is-blank"></div>'),
        ...Array.from({ length: days }, (_, index) => {
          const date = `${year}-${String(month).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`;
          const onDay = marks.get(date) || [];
          const bank = onDay.find((entry) => entry.kind === 'public');
          const school = onDay.find((entry) => entry.kind === 'school');

          /* A week is owned by its Monday, so every day looks back to the
             Monday it belongs to for the check-in state. */
          const monday = addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
          const week = byWeekStart.get(monday);
          const state_ = week ? (week.checkin_enabled === false ? 'off' : 'on') : null;

          return `<div class="cal-cell ${bank ? 'is-bank' : ''} ${school ? 'is-school' : ''}
              ${date === today ? 'is-today' : ''}"
              ${week ? `data-cal-week="${week.id}" role="button" tabindex="0"` : ''}
              title="${escapeHtml([bank?.name, school?.name].filter(Boolean).join(' · '))}">
            <span class="cal-date">${index + 1}</span>
            ${state_ ? `<span class="cal-dot k-${state_}"></span>` : ''}
            ${bank ? `<span class="cal-tag">${escapeHtml(bank.name.replace(' Bank Holiday', '').replace(' (substitute)', '*'))}</span>` : ''}
          </div>`;
        }),
      ];
      return `<section class="cal-month">
        <h4>${escapeHtml(new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-IE', { month: 'long', year: 'numeric', timeZone: 'UTC' }))}</h4>
        <div class="cal-grid">
          ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day) => `<div class="cal-head">${day}</div>`).join('')}
          ${cells.join('')}
        </div>
      </section>`;
    }).join('')}</div>
    <p class="muted small">Bank holidays are exact. School breaks are the usual pattern rather than any one school's calendar — worth checking against the Department's dates before a term is built on them. Click any day to jump to its week.</p>
  </section>`;
}

function checkinRow(week, today) {
  const past = String(week.week_start).slice(0, 10) < today;
  const disabled = week.checkin_enabled === false;
  // Named on the row as well as drawn on the calendar: most of this screen's
  // work happens in the list, and that is where the clash needs to be visible.
  const marks = holidaysInWeek(String(week.week_start).slice(0, 10));
  return `<tr class="${disabled ? 'is-off' : ''} ${past ? 'is-past' : ''}" data-week-row="${week.id}">
    <td class="pick"><input type="checkbox" class="week-pick" value="${week.id}" aria-label="Select week of ${escapeHtml(fmtWeek(week.week_start))}"></td>
    <td><strong>${escapeHtml(fmtWeek(week.week_start))}</strong>${past ? '<span class="muted small"> · past</span>' : ''}</td>
    <td><label class="toggle-row"><span class="toggle"><input type="checkbox" data-week-enabled="${week.id}" ${disabled ? '' : 'checked'}><span></span></span>${disabled ? 'Off' : 'On'}</label></td>
    <td><input type="datetime-local" class="compact" data-week-release="${week.id}" value="${toZonedInput(week.checkin_release_at)}" ${disabled ? 'disabled' : ''}></td>
    <td><input type="datetime-local" class="compact" data-week-due="${week.id}" value="${toZonedInput(week.checkin_due_at)}" ${disabled ? 'disabled' : ''}></td>
    <td><select class="select compact" data-week-hard="${week.id}" ${disabled ? 'disabled' : ''}>
      <option value="hard" ${week.checkin_hard_deadline === false ? '' : 'selected'}>Hard</option>
      <option value="soft" ${week.checkin_hard_deadline === false ? 'selected' : ''}>Soft</option>
    </select></td>
    <td><input class="compact" data-week-label="${week.id}" value="${escapeHtml(week.label || '')}" placeholder="e.g. Christmas week" ${disabled ? '' : ''}>
      ${marks.length ? `<span class="wk-holiday">${marks.map((mark) => escapeHtml(mark.name)).join(' · ')}</span>` : ''}</td>
    <td class="row-actions"><button class="btn small" data-week-save="${week.id}">Save</button>
      <button class="btn small danger" data-week-delete="${week.id}" title="Delete this week">${svg.trash}</button></td>
  </tr>`;
}

const DAY_CHOICES = [1,2,3,4,5,6,7].map((value) => ({ value, label: DAY_NAMES[value] }));

/* Build a term's worth of check-ins in one pass: pick the range and the weekly
   times, then look at exactly which weeks it will create and switch off the ones
   you do not want, before anything is written. */
function openCheckinScheduleModal() {
  const klass = state.classes.find((row) => row.id === state.checkinClassId);
  const today = toZonedInput(new Date()).slice(0, 10);
  const inTwelveWeeks = toZonedInput(new Date(Date.now() + 12 * 7 * 86400000)).slice(0, 10);
  state.scheduleSkips = new Set();

  const dayOptions = (selected) => DAY_CHOICES.map((day) => `<option value="${day.value}" ${day.value === selected ? 'selected' : ''}>${day.label}</option>`).join('');

  modal({
    title: 'Create check-ins',
    subtitle: klass ? classLabel(klass) : '',
    wide: true,
    body: `
      <div class="schedule-grid">
        <div class="form-field"><label for="sched-start">First week</label><input id="sched-start" type="date" value="${today}"></div>
        <div class="form-field"><label for="sched-end">Last week</label><input id="sched-end" type="date" value="${inTwelveWeeks}"></div>
      </div>
      <div class="schedule-grid">
        <div class="form-field"><label for="sched-release-day">Opens to students</label>
          <div class="inline-fields"><select id="sched-release-day">${dayOptions(5)}</select><input id="sched-release-time" type="time" value="10:00"></div>
          <div class="muted small">Students cannot see a check-in before this.</div>
        </div>
        <div class="form-field"><label for="sched-due-day">Closes</label>
          <div class="inline-fields"><select id="sched-due-day">${dayOptions(7)}</select><input id="sched-due-time" type="time" value="23:55"></div>
          <div class="muted small">Times are ${escapeHtml(classTimezone())}.</div>
        </div>
      </div>
      <label class="toggle-row"><span class="toggle"><input id="sched-hard" type="checkbox" checked><span></span></span>Hard deadline, the form closes when it is due</label>
      <div class="section-title">Weeks this will create</div>
      <p class="muted small">Untick any week you do not want a check-in to go out. It stays on the tracker as a teaching week, but nothing is asked of the students.</p>
      <div id="sched-preview" class="schedule-preview"></div>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="sched-apply">Create check-ins</button>`,
    onOpen() {
      const refresh = () => renderSchedulePreview();
      ['sched-start','sched-end','sched-release-day','sched-release-time','sched-due-day','sched-due-time'].forEach((id) => {
        document.getElementById(id).addEventListener('change', refresh);
      });
      renderSchedulePreview();
      document.getElementById('sched-apply').addEventListener('click', applyCheckinSchedule);
    },
  });
}

/** Every Monday between the two dates, so the exceptions can be picked by eye. */
function scheduleWeeks() {
  const start = document.getElementById('sched-start').value;
  const end = document.getElementById('sched-end').value;
  if (!start || !end) return [];
  const toMonday = (value) => {
    const date = new Date(`${value}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date;
  };
  const first = toMonday(start), last = toMonday(end);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime()) || last < first) return [];
  const weeks = [];
  for (let cursor = first; cursor <= last && weeks.length <= 106; cursor = new Date(cursor.getTime() + 7 * 86400000)) {
    weeks.push(cursor.toISOString().slice(0, 10));
  }
  return weeks;
}

function renderSchedulePreview() {
  const target = document.getElementById('sched-preview');
  const weeks = scheduleWeeks();
  const releaseDay = Number(document.getElementById('sched-release-day').value);
  const releaseTime = document.getElementById('sched-release-time').value || '10:00';
  const dueDay = Number(document.getElementById('sched-due-day').value);
  const dueTime = document.getElementById('sched-due-time').value || '23:55';

  if (!weeks.length) {
    target.innerHTML = '<div class="empty-state"><h3>No weeks in that range</h3><p>Check the first and last week.</p></div>';
    return;
  }
  if (weeks.length > 105) {
    target.innerHTML = '<div class="error-banner">That range covers more than two years. Choose a shorter run.</div>';
    return;
  }

  const dayLabel = (monday, day) => {
    const date = new Date(`${monday}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + day - 1);
    return new Intl.DateTimeFormat('en-IE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
  };
  const on = weeks.filter((week) => !state.scheduleSkips.has(week)).length;

  target.innerHTML = `<div class="schedule-summary"><strong>${on} check-in${on === 1 ? '' : 's'}</strong> across ${weeks.length} week${weeks.length === 1 ? '' : 's'}${weeks.length - on ? ` · ${weeks.length - on} skipped` : ''}</div>
    <ul class="schedule-list">${weeks.map((week) => {
      const skipped = state.scheduleSkips.has(week);
      return `<li class="${skipped ? 'is-skipped' : ''}">
        <label class="toggle-row"><span class="toggle"><input type="checkbox" data-sched-week="${week}" ${skipped ? '' : 'checked'}><span></span></span>
          <span class="schedule-week"><strong>Week of ${escapeHtml(fmtWeek(week))}</strong>
          <span>${skipped ? 'No check-in this week' : `Opens ${escapeHtml(dayLabel(week, releaseDay))} at ${escapeHtml(releaseTime)} · closes ${escapeHtml(dayLabel(week, dueDay))} at ${escapeHtml(dueTime)}`}</span></span>
        </label>
      </li>`;
    }).join('')}</ul>`;

  target.querySelectorAll('[data-sched-week]').forEach((box) => box.addEventListener('change', () => {
    if (box.checked) state.scheduleSkips.delete(box.dataset.schedWeek);
    else state.scheduleSkips.add(box.dataset.schedWeek);
    renderSchedulePreview();
  }));
}

/* Deleting a week, as opposed to switching its check-in off.
   ------------------------------------------------------------------
   Off is the right answer for a bank holiday: the week stays in the tracker as
   a deliberate gap, and everything already in it is kept. Delete is for a week
   that should never have existed — a term built two weeks too long, or a run
   created against the wrong dates.

   Because the two are one click apart and only one of them is reversible, the
   confirmation says what is in the week and points back at the other option. */
async function confirmDeleteWeek(weekId) {
  let impact;
  try { impact = await api(`/api/admin/weeks/${weekId}/impact`); }
  catch (error) { return showToast(error.message, 'error'); }

  if (impact.assignments > 0) {
    return showToast(
      `This week still carries ${impact.assignments} assignment${impact.assignments === 1 ? '' : 's'}. Delete or move ${impact.assignments === 1 ? 'it' : 'them'} first.`,
      'error',
    );
  }

  const ok = await askConfirm({
    title: `Delete the week of ${fmtWeek(impact.week_start)}?`,
    message: impact.work
      ? `It holds ${impact.checkins} submitted check-in${impact.checkins === 1 ? '' : 's'} and ${impact.attendance} attendance record${impact.attendance === 1 ? '' : 's'}, and they go with it. This cannot be undone — switching the check-in off instead keeps the week and everything in it.`
      : 'Nothing has been submitted for this week, so nothing else goes with it.',
    confirmLabel: 'Delete week', danger: true,
  });
  if (!ok) return;

  try {
    // The count is sent back so the server can refuse a stale confirmation —
    // work submitted between the warning and the click must not be lost.
    await api(`/api/admin/weeks/${weekId}?confirmWork=${impact.work}`, { method: 'DELETE' });
    state.teachingWeeks = await api(`/api/admin/teaching-weeks?classId=${state.checkinClassId}`);
    renderAdmin();
    showToast('Week deleted');
  } catch (error) { showToast(error.message, 'error'); }
}

async function applyCheckinSchedule() {
  const weeks = scheduleWeeks();
  if (!weeks.length) return showToast('Choose a first and last week', 'error');
  const [releaseHour, releaseMinute] = (document.getElementById('sched-release-time').value || '10:00').split(':').map(Number);
  const [dueHour, dueMinute] = (document.getElementById('sched-due-time').value || '23:55').split(':').map(Number);
  const button = document.getElementById('sched-apply');
  button.disabled = true; button.textContent = 'Creating…';
  try {
    const result = await api(`/api/admin/classes/${state.checkinClassId}/checkin-schedule`, {
      method: 'POST',
      body: {
        startDate: weeks[0],
        endDate: weeks.at(-1),
        skipWeekStarts: [...state.scheduleSkips],
        releaseDay: Number(document.getElementById('sched-release-day').value),
        releaseHour, releaseMinute,
        dueDay: Number(document.getElementById('sched-due-day').value),
        dueHour, dueMinute,
        hardDeadline: document.getElementById('sched-hard').checked,
      },
    });
    closeModal();
    await renderAdmin();
    showToast(`${result.created} week${result.created === 1 ? '' : 's'} created, ${result.updated} updated${result.skipped ? `, ${result.skipped} left switched off` : ''}`);
  } catch (error) {
    showToast(error.message, 'error');
    button.disabled = false; button.textContent = 'Create check-ins';
  }
}

function bindCheckins() {
  const classSelect = document.getElementById('checkin-class');
  if (!classSelect) return;
  classSelect.addEventListener('change', async () => { state.checkinClassId = classSelect.value; await renderAdmin(); });
  document.getElementById('checkin-select-all')?.addEventListener('change', (event) => {
    document.querySelectorAll('.week-pick').forEach((box) => { box.checked = event.target.checked; });
  });
  document.getElementById('checkin-select-none')?.addEventListener('click', () => {
    document.querySelectorAll('.week-pick').forEach((box) => { box.checked = false; });
    document.getElementById('checkin-select-all').checked = false;
  });

  const picked = () => [...document.querySelectorAll('.week-pick:checked')].map((box) => box.value);
  const bulk = async (enabled) => {
    const weekIds = picked();
    if (!weekIds.length) return showToast('Select some weeks first', 'error');
    try {
      const result = await api('/api/admin/weeks/bulk-checkin', { method: 'POST', body: { weekIds, enabled } });
      await renderAdmin();
      showToast(`${result.updated} week${result.updated === 1 ? '' : 's'} turned ${enabled ? 'on' : 'off'}`);
    } catch (error) { showToast(error.message, 'error'); }
  };
  document.getElementById('checkin-schedule')?.addEventListener('click', openCheckinScheduleModal);

  document.querySelectorAll('[data-checkin-view]').forEach((button) =>
    button.addEventListener('click', () => {
      state.checkinView = button.dataset.checkinView;
      renderAdmin();
    }));

  /* A day on the calendar is a way into its week, so clicking one goes back to
     the list with that row highlighted — the calendar answers "which weeks",
     the list is where they are changed. */
  document.querySelectorAll('[data-cal-week]').forEach((cell) => {
    const open = () => {
      state.checkinView = 'list';
      state.highlightWeek = cell.dataset.calWeek;
      renderAdmin();
      const row = document.querySelector(`[data-week-row="${cell.dataset.calWeek}"]`);
      row?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      row?.classList.add('is-found');
    };
    cell.addEventListener('click', open);
    cell.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
    });
  });

  document.querySelectorAll('[data-week-delete]').forEach((button) =>
    button.addEventListener('click', () => confirmDeleteWeek(button.dataset.weekDelete)));
  document.getElementById('checkin-bulk-off')?.addEventListener('click', () => bulk(false));
  document.getElementById('checkin-bulk-on')?.addEventListener('click', () => bulk(true));

  // Toggling a week takes effect immediately; the times need an explicit save.
  document.querySelectorAll('[data-week-enabled]').forEach((box) => box.addEventListener('change', async () => {
    try {
      await api(`/api/admin/weeks/${box.dataset.weekEnabled}/checkin`, { method: 'PUT', body: { enabled: box.checked } });
      await renderAdmin();
      showToast(box.checked ? 'Check-in switched on' : 'Check-in switched off for that week');
    } catch (error) { showToast(error.message, 'error'); }
  }));

  document.querySelectorAll('[data-week-save]').forEach((button) => button.addEventListener('click', async () => {
    const id = button.dataset.weekSave;
    const value = (attribute) => document.querySelector(`[data-week-${attribute}="${id}"]`);
    try {
      await api(`/api/admin/weeks/${id}/checkin`, {
        method: 'PUT',
        body: {
          releaseAt: fromZonedInput(value('release').value),
          dueAt: fromZonedInput(value('due').value),
          hardDeadline: value('hard').value === 'hard',
          label: value('label').value.trim() || null,
        },
      });
      showToast('Week saved');
    } catch (error) { showToast(error.message, 'error'); }
  }));
}

/* ------------------------------------------------------------------
   Courses.

   A shelf of course cards, then a lesson page: the recording large at the top,
   the notes under it, and the contents beside it with a tick against everything
   already watched. One implementation for both roles — the administrator gets
   editing controls in the same places rather than a separate screen, because a
   course being built and a course being taken are the same thing seen twice.
   ------------------------------------------------------------------ */

const courseApi = () => (isAdmin() ? '/api/admin' : '/api/student');

async function loadCourses() {
  try { state.courses = (await api(`${courseApi()}/courses`)).courses; }
  catch (error) { showToast(error.message, 'error'); state.courses = []; }
}

async function openCourse(courseId, lessonId = null) {
  try { state.course = await api(`${courseApi()}/courses/${courseId}`); }
  catch (error) { return showToast(error.message, 'error'); }
  // Straight to where they left off, unless a particular lesson was asked for.
  state.lessonId = lessonId || state.course.resumeLessonId;
  renderCourseView();
}

/* Which of the two course screens to draw.
   ------------------------------------------------------------------
   The administrator path used to render the lesson page unconditionally, so
   pressing "All courses" cleared the course and then drew a page for the course
   that was no longer there — an empty screen with no way back except a reload.
   Both roles now pick the same way: a course in hand means the lesson page,
   otherwise the shelf. */
function renderCourseView() {
  state.view = 'courses';
  if (isAdmin()) {
    shell({
      nav: adminNav(),
      content: state.course ? coursePage() : coursesView(),
      title: 'Courses',
      roleLabel: 'Administrator',
    });
    bindAdminView();
    bindCourse();
  } else {
    /* renderStudent binds the course page itself. Binding again here made
       every handler fire twice: a section fold that undid itself, a lesson
       opened twice, the practice player asked for twice. */
    renderStudent();
  }
}

const allLessons = (course) => (course?.modules || []).flatMap((module) => module.lessons);
const currentLesson = () => allLessons(state.course).find((lesson) => lesson.id === state.lessonId) || null;

/* ---- The shelf --------------------------------------------------- */

function courseCard(course) {
  const percent = course.percent || 0;
  const lessons = course.lesson_count || 0;
  return `<article class="cc" data-open-course="${course.id}">
    <div class="cc-cover" ${course.cover_url ? `style="background-image:url('${escapeHtml(course.cover_url)}')"` : ''}>
      ${course.cover_url ? '' : `<span>${escapeHtml(initials(course.title))}</span>`}
      ${course.published === false ? '<b class="cc-draft">Draft</b>' : ''}
      ${course.on_demand ? '<b class="cc-tag">On-Demand</b>' : ''}
      ${isAdmin() ? `<button type="button" class="cc-menu" data-course-menu="${course.id}"
        aria-label="Manage ${escapeHtml(course.title)}" title="Manage this course">${svg.dots}</button>` : ''}
    </div>
    <div class="cc-body">
      <h3>${escapeHtml(course.title)}</h3>
      ${course.description ? `<p>${escapeHtml(course.description)}</p>` : ''}
      <div class="cc-foot">
        <span class="cc-count">${lessons} ${lessons === 1 ? 'lesson' : 'lessons'}</span>
        ${isAdmin()
          // Who a course reaches is the thing most easily got wrong, so it is on
          // the card rather than one click inside the settings.
          ? `<span class="cc-who">${course.open_to_all
              ? 'Every class'
              : (course.classes?.length
                  ? `${course.classes.length} class${course.classes.length === 1 ? '' : 'es'}`
                  : 'No class yet')}</span>`
          : `<span class="cc-pct">${percent}%</span>`}
      </div>
      ${isAdmin() ? '' : `<div class="cc-bar"><span style="width:${percent}%"></span></div>`}
    </div>
  </article>`;
}

/* Teaching plans.
   ------------------------------------------------------------------
   What a course is meant to cover, week by week, and what has been. The teacher
   ticks items off as they are taught, so the plan doubles as the record of where
   the term actually got to, which is the thing nobody has when they need it in
   April.

   Students never see this. There is no route for it on their side. */
function plansView() {
  const courses = state.plans || [];
  if (!courses.length) {
    return `${pageHeader('Teaching', 'Plans', 'What each course covers, week by week.')}
      <div class="empty-state"><h3>No courses yet</h3><p>A plan belongs to a course, so make the course first.</p></div>`;
  }

  return `${pageHeader('Teaching', 'Plans', 'What each course covers, week by week, and what has been taught.')}
    <div class="class-grid">${courses.map((course) => {
      const has = Boolean(course.plan_id);
      const pct = has && course.total ? Math.round((course.done / course.total) * 100) : 0;
      return `<article class="card class-card">
        <div class="card-actions">
          <div><h3>${escapeHtml(course.title)}</h3>
            <p>${has ? escapeHtml(course.plan_title) : 'No plan yet'}</p></div>
          ${has
            ? `<button class="btn small" data-open-plan="${course.id}">Open plan</button>`
            : `<button class="btn small primary" data-import-plan="${course.id}">Add the plan</button>`}
        </div>
        ${has ? `<div class="mini-stats">
          <span class="mini-stat ${pct === 100 ? 'good' : ''}">${course.done} of ${course.total} covered</span>
          <span class="mini-stat">${pct}%</span>
        </div>
        <div class="plan-bar"><i style="width:${pct}%"></i></div>` : `<p class="muted small">Bring in the Irish for Primary Teaching plan, or leave this course without one.</p>`}
      </article>`;
    }).join('')}</div>`;
}

/* One plan, open.
   Grouped by week because that is how it is taught and how somebody looks for
   their place in it. The categories are coloured rather than grouped, since a
   week deliberately mixes them. */
function planView() {
  const plan = state.plan;
  if (!plan) return '<div class="empty-state"><h3>Plan not found</h3></div>';
  const pct = plan.progress.total ? Math.round((plan.progress.done / plan.progress.total) * 100) : 0;

  const actions = `
    <button class="btn" id="plan-back">All plans</button>
    <button class="btn" id="plan-export">Export the checklist</button>
    <button class="btn danger" id="plan-remove">Remove plan</button>`;

  const mode = state.planMode || 'list';
  /* Three ways of looking at the same plan. Ticking off is the everyday one, so
     it is the default; building is what happens once a term; the topic list is
     what somebody opens when the question is "what have we not covered". */
  const modes = `<div class="view-switch">
    <button class="view-tab ${mode === 'list' ? 'active' : ''}" data-plan-mode="list">${svg.note} Checklist</button>
    <button class="view-tab ${mode === 'build' ? 'active' : ''}" data-plan-mode="build">${svg.grid} Builder</button>
    <button class="view-tab ${mode === 'topics' ? 'active' : ''}" data-plan-mode="topics">${svg.library} Topics</button>
  </div>`;

  return `${pageHeader('Teaching', escapeHtml(plan.title), `${escapeHtml(plan.course_title)} · ${plan.progress.done} of ${plan.progress.total} covered`, actions)}
    <div class="card toolbar"><div class="toolbar-group">${modes}</div></div>
    ${mode === 'topics' ? planTopicsView() : mode === 'build' ? planBuilderView(plan) : planChecklistView(plan, pct)}`;
}

function planChecklistView(plan, pct) {
  return `<div class="plan-checklist">
    <section class="card plan-summary">
      <div class="plan-bar big"><i style="width:${pct}%"></i></div>
      <p class="muted small">${pct}% of the plan taught${plan.starts_on ? ` · starts ${escapeHtml(fmtDate(plan.starts_on, { dateStyle: 'medium' }))}` : ''}${plan.break_start ? ` · break ${escapeHtml(fmtDate(plan.break_start, { dateStyle: 'short' }))} to ${escapeHtml(fmtDate(plan.break_end, { dateStyle: 'short' }))}` : ''}</p>
    </section>
    <div class="plan-weeks">${plan.weeks.map((week) => {
      const done = week.items.filter((item) => item.doneAt).length;
      const all = week.items.length && done === week.items.length;
      return `<section class="card plan-week ${all ? 'is-done' : ''}">
        <div class="plan-week-head">
          <div><strong>${escapeHtml(week.name)}</strong>
            ${week.items.length ? `<span class="muted small">${done} of ${week.items.length}</span>` : '<span class="muted small">Nothing scheduled</span>'}</div>
          ${week.items.length ? `<button class="btn small" data-plan-week-all="${week.id}" data-all-done="${all}">${all ? 'Clear week' : 'Tick the week'}</button>` : ''}
        </div>
        ${/* Always a list, even when the week is empty, so a week that has
             nothing in it is still somewhere a topic can be dragged to. */''}
        <ul class="plan-items plan-drop" data-week="${week.id}">${week.items.map((item) => `
          <li class="plan-item plan-item-drag ${item.doneAt ? 'is-done' : ''}" draggable="true" data-item="${item.id}">
            <span class="plan-grip" aria-hidden="true" title="Drag this to another week">⠿</span>
            <label>
              <input type="checkbox" data-plan-item="${item.id}" ${item.doneAt ? 'checked' : ''}>
              <span class="plan-item-title">${escapeHtml(item.title)}</span>
            </label>
            <span class="plan-cat ${catClass(item.category)}">${escapeHtml(item.category || '')}</span>
            ${item.doneAt ? `<span class="plan-when" title="${escapeHtml(`Ticked by ${item.doneBy || 'somebody'}`)}">${escapeHtml(fmtDate(item.doneAt, { dateStyle: 'short' }))}</span>` : ''}
          </li>`).join('')}</ul>
        ${week.items.length ? '' : '<p class="muted small plan-drop-hint">Nothing here yet. Drag a topic in from another week.</p>'}
        ${week.homework ? `<div class="plan-homework"><strong>Homework</strong>${richText(week.homework)}</div>` : ''}
        ${week.notes ? `<div class="plan-notes">${richText(week.notes)}</div>` : ''}
      </section>`;
    }).join('')}</div>
  </div>`;
}

/* The builder: the bank on the left, the weeks on the right, dragging between
   them. Every drag also has a plain control beside it (a week picker on a topic,
   a remove on an item) so the plan can still be built on a phone, where HTML5
   dragging does nothing at all. */
function planBuilderView(plan) {
  const bank = state.planTopics;
  if (!bank) return '<div class="card"><p class="muted small">Loading the topics…</p></div>';

  const search = (state.planBankSearch || '').toLowerCase();
  const onlyFree = state.planBankOnlyFree !== false;
  const topics = bank.topics.filter((topic) => {
    if (onlyFree && topic.weeks.length) return false;
    if (search && !topic.title.toLowerCase().includes(search)
      && !String(topic.category || '').toLowerCase().includes(search)) return false;
    return true;
  });

  const weekOptions = plan.weeks.map((week) => `<option value="${week.id}">${escapeHtml(week.name)}</option>`).join('');

  return `<div class="plan-builder">
    <aside class="card plan-bank">
      <div class="plan-bank-head">
        <strong>Topic bank</strong>
        <span class="muted small">${bank.counts.unscheduled} of ${bank.counts.total} not on the plan</span>
      </div>
      <input class="input" id="plan-bank-search" placeholder="Search the topics" value="${escapeHtml(state.planBankSearch || '')}">
      <label class="plan-bank-filter"><input type="checkbox" id="plan-bank-free" ${onlyFree ? 'checked' : ''}> Only the ones not scheduled</label>
      ${topics.length ? `<ul class="plan-bank-list">${topics.map((topic) => `
        <li class="plan-bank-item ${topic.weeks.length ? 'is-on' : ''}" draggable="true" data-topic="${topic.id}">
          <span class="plan-grip" aria-hidden="true">⠿</span>
          <div class="plan-bank-body">
            <span class="plan-bank-title">${escapeHtml(topic.title)}</span>
            <span class="plan-bank-meta">
              <span class="plan-cat ${catClass(topic.category)}">${escapeHtml(topic.category || '')}</span>
              ${topic.weeks.length ? `<span class="muted small">${escapeHtml(topic.weeks.map((week) => week.name).join(', '))}</span>` : ''}
            </span>
          </div>
          <select class="select plan-bank-add" data-topic-add="${topic.id}" title="Put this topic into a week">
            <option value="">Add to…</option>${weekOptions}
          </select>
        </li>`).join('')}</ul>`
        : `<p class="muted small plan-bank-empty">${search ? 'Nothing matches that.' : 'Every topic is on the plan.'}</p>`}
    </aside>

    <div class="plan-build-weeks">${plan.weeks.map((week) => `
      <section class="card plan-week plan-week-drop" data-week="${week.id}">
        <div class="plan-week-head">
          <div><strong>${escapeHtml(week.name)}</strong>
            <span class="muted small">${week.items.length ? `${week.items.length} ${week.items.length === 1 ? 'topic' : 'topics'}` : 'Nothing scheduled'}</span></div>
        </div>
        <ul class="plan-drop" data-week="${week.id}">${week.items.map((item) => `
          <li class="plan-item plan-item-drag ${item.doneAt ? 'is-done' : ''}" draggable="true" data-item="${item.id}">
            <span class="plan-grip" aria-hidden="true">⠿</span>
            <span class="plan-item-title">${escapeHtml(item.title)}</span>
            <span class="plan-cat ${catClass(item.category)}">${escapeHtml(item.category || '')}</span>
            <button class="plan-item-remove" data-item-remove="${item.id}" title="Take it off the plan" aria-label="Take ${escapeHtml(item.title)} off the plan">${svg.x}</button>
          </li>`).join('')}</ul>
        ${week.items.length ? '' : '<p class="muted small plan-drop-hint">Drag a topic in here.</p>'}
      </section>`).join('')}</div>
  </div>`;
}

/* Everything the course covers, in the three parts of the exam, and whether it
   has found a week yet. The section a topic belongs to is a guess made from the
   original file, so it is a dropdown rather than a label. */
function planTopicsView() {
  const bank = state.planTopics;
  if (!bank) return '<div class="card"><p class="muted small">Loading the topics…</p></div>';

  return `<div class="plan-topics">
    <section class="card plan-summary">
      <p class="muted small">${bank.counts.total} topics · ${bank.counts.scheduled} on the plan · ${bank.counts.unscheduled} still to place</p>
    </section>
    ${bank.groups.map((group) => {
      const on = group.topics.filter((topic) => topic.weeks.length).length;
      return `<section class="card plan-group">
        <div class="plan-group-head">
          <h3>${escapeHtml(group.name)}</h3>
          <span class="muted small">${on} of ${group.topics.length} on the plan</span>
          <button class="btn small" data-add-topic="${escapeHtml(group.name)}">Add a topic</button>
        </div>
        <ul class="plan-topic-list">${group.topics.map((topic) => {
          const scheduled = topic.weeks.length > 0;
          return `<li class="plan-topic ${scheduled ? 'is-on' : ''}">
            <span class="plan-topic-mark" aria-hidden="true">${scheduled ? svg.check : ''}</span>
            <span class="plan-topic-title">${escapeHtml(topic.title)}</span>
            <span class="plan-cat ${catClass(topic.category)}">${escapeHtml(topic.category || '')}</span>
            <span class="plan-topic-weeks">${scheduled
              ? escapeHtml(topic.weeks.map((week) => week.name).join(', '))
              : 'Not scheduled'}</span>
            <select class="select plan-topic-group" data-topic-group="${topic.id}" aria-label="Which part of the exam ${escapeHtml(topic.title)} belongs to">
              ${['Oral', 'Paper 1', 'Paper 2'].map((name) => `<option value="${name}" ${name === topic.examGroup ? 'selected' : ''}>${name}</option>`).join('')}
            </select>
            <button class="plan-item-remove" data-topic-remove="${topic.id}" title="Take this topic off the course" aria-label="Take ${escapeHtml(topic.title)} off the course">${svg.x}</button>
          </li>`;
        }).join('')}</ul>
        ${group.topics.length ? '' : '<p class="muted small plan-drop-hint">Nothing in this part of the exam yet.</p>'}
      </section>`;
    }).join('')}
  </div>`;
}

/* The stylesheet spells these without a separator, .plan-cat.catoral and so
   on, so the class has to be built the same way. */
function catClass(category) {
  return `cat${String(category || '').toLowerCase().replace(/[^a-z]/g, '')}`;
}


/* Redraw the builder alone, keeping the page where it was. A plan is thirty six
   weeks long, so jumping back to the top after every drag would make it
   unusable. */
async function refreshPlanBuilder() {
  const top = window.scrollY;
  /* Called from the failure path as well as the success one, so a plan that has
     been removed in another tab has to land on the picker rather than throw out
     of a drop handler where nothing would catch it. */
  const [plan, topics] = await Promise.all([
    api(`/api/admin/plans/${state.planCourseId}`).catch(() => null),
    api(`/api/admin/plans/${state.planCourseId}/topics`).catch(() => null),
  ]);
  if (!plan || !topics) { state.planCourseId = null; await loadAdmin(); return; }
  state.plan = plan;
  state.planTopics = topics;
  const host = document.querySelector('.plan-builder');
  if (!host) { await loadAdmin(); return; }
  host.outerHTML = planBuilderView(plan);
  bindPlanBuilder();
  window.scrollTo({ top });
}

/** The order a week is in on screen, which is what the server is told. */
function weekOrder(list) {
  return Array.from(list.querySelectorAll('[data-item]')).map((row) => row.dataset.item);
}

/** Which row a drop at this height lands above, or null for the end. */
function dropTarget(list, y) {
  const rows = Array.from(list.querySelectorAll('.plan-item-drag:not(.is-dragging)'));
  return rows.find((row) => {
    const box = row.getBoundingClientRect();
    return y < box.top + box.height / 2;
  }) || null;
}

/**
 * Dragging items about, in whichever view is on screen.
 *
 * The checklist and the builder draw the same weeks differently, so they share
 * the dragging rather than each having its own: a row is a .plan-item-drag, a
 * week is a .plan-drop, and the view says how to redraw itself afterwards.
 */
function bindPlanItemDrag(refresh) {
  document.querySelectorAll('.plan-item-drag').forEach((row) => {
    row.addEventListener('dragstart', (event) => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', `item:${row.dataset.item}`);
      row.classList.add('is-dragging');
    });
    row.addEventListener('dragend', () => {
      row.classList.remove('is-dragging');
      document.querySelectorAll('.plan-drop').forEach((list) => list.classList.remove('is-over'));
    });
  });

  document.querySelectorAll('.plan-drop').forEach((list) => {
    list.addEventListener('dragover', (event) => {
      event.preventDefault();
      list.classList.add('is-over');
      /* The dragged row moves with the cursor, so what is on screen during the
         drag is what the week will look like after it. */
      const dragging = document.querySelector('.plan-item-drag.is-dragging');
      if (!dragging) return;
      const before = dropTarget(list, event.clientY);
      if (before) list.insertBefore(dragging, before);
      else list.appendChild(dragging);
    });
    list.addEventListener('dragleave', (event) => {
      if (!list.contains(event.relatedTarget)) list.classList.remove('is-over');
    });
    list.addEventListener('drop', async (event) => {
      event.preventDefault();
      list.classList.remove('is-over');
      const payload = event.dataTransfer.getData('text/plain') || '';
      const weekId = list.dataset.week;
      try {
        if (payload.startsWith('topic:')) {
          const before = dropTarget(list, event.clientY);
          const created = await api(`/api/admin/plan-weeks/${weekId}/items`,
            { method: 'POST', body: { topicId: payload.slice(6) } });
          if (before) {
            // It was added at the end, so say where it actually goes.
            const ids = weekOrder(list);
            ids.splice(ids.indexOf(before.dataset.item), 0, created.id);
            await api(`/api/admin/plan-weeks/${weekId}/order`, { method: 'PUT', body: { itemIds: ids } });
          }
          await refresh();
          showToast('Added to the plan');
        } else if (payload.startsWith('item:')) {
          await api(`/api/admin/plan-weeks/${weekId}/order`,
            { method: 'PUT', body: { itemIds: weekOrder(list) } });
          await refresh();
        }
      } catch (error) {
        showToast(error.message, 'error');
        await refresh();
      }
    });
  });
}

function bindPlanBuilder() {
  const search = document.getElementById('plan-bank-search');
  if (search) {
    /* Filtering is local to what is already loaded, so it redraws as it is
       typed without going near the server. */
    search.addEventListener('input', () => {
      state.planBankSearch = search.value;
      const host = document.querySelector('.plan-builder');
      if (!host) return;
      host.outerHTML = planBuilderView(state.plan);
      bindPlanBuilder();
      const again = document.getElementById('plan-bank-search');
      if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    });
  }
  document.getElementById('plan-bank-free')?.addEventListener('change', (event) => {
    state.planBankOnlyFree = event.target.checked;
    const host = document.querySelector('.plan-builder');
    if (!host) return;
    host.outerHTML = planBuilderView(state.plan);
    bindPlanBuilder();
  });

  // Dragging a topic out of the bank. Items are dragged in both views.
  document.querySelectorAll('.plan-bank-item').forEach((row) => {
    row.addEventListener('dragstart', (event) => {
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.setData('text/plain', `topic:${row.dataset.topic}`);
      row.classList.add('is-dragging');
    });
    row.addEventListener('dragend', () => row.classList.remove('is-dragging'));
  });
  bindPlanItemDrag(refreshPlanBuilder);

  /* Dragging does nothing on a touch screen, so a topic can also be put into a
     week by picking one. */
  document.querySelectorAll('[data-topic-add]').forEach((select) => select.addEventListener('change', async () => {
    const weekId = select.value;
    if (!weekId) return;
    select.disabled = true;
    try {
      await api(`/api/admin/plan-weeks/${weekId}/items`,
        { method: 'POST', body: { topicId: select.dataset.topicAdd } });
      await refreshPlanBuilder();
      showToast('Added to the plan');
    } catch (error) {
      select.disabled = false;
      select.value = '';
      showToast(error.message, 'error');
    }
  }));

  document.querySelectorAll('[data-item-remove]').forEach((button) => button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await api(`/api/admin/plan-items/${button.dataset.itemRemove}`, { method: 'DELETE' });
      await refreshPlanBuilder();
      showToast('Taken off the plan');
    } catch (error) {
      button.disabled = false;
      showToast(error.message, 'error');
    }
  }));
}

function bindPlanTopics() {
  document.querySelectorAll('[data-topic-group]').forEach((select) => {
    const was = select.value;
    select.addEventListener('change', async () => {
      try {
        await api(`/api/admin/plan-topics/${select.dataset.topicGroup}`,
          { method: 'PATCH', body: { examGroup: select.value } });
        await refreshPlanTopics();
      } catch (error) {
        select.value = was;
        showToast(error.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-add-topic]').forEach((button) => button.addEventListener('click',
    () => addTopicModal(button.dataset.addTopic)));

  document.querySelectorAll('[data-topic-remove]').forEach((button) => button.addEventListener('click',
    () => confirmRemoveTopic(button.dataset.topicRemove)));
}

/* The topic list redraws itself, so moving a topic between sections does not
   scroll ninety seven rows back to the top. */
async function refreshPlanTopics() {
  const top = window.scrollY;
  const topics = await api(`/api/admin/plans/${state.planCourseId}/topics`).catch(() => null);
  if (!topics) { state.planCourseId = null; await loadAdmin(); return; }
  state.planTopics = topics;
  const host = document.querySelector('.plan-topics');
  if (!host) { await loadAdmin(); return; }
  host.outerHTML = planTopicsView();
  bindPlanTopics();
  window.scrollTo({ top });
}

/* A topic the packaged plan did not know about. It goes into the bank without a
   week, which is where the builder picks it up from. */
function addTopicModal(examGroup) {
  const categories = [...new Set((state.planTopics?.topics || [])
    .map((topic) => topic.category).filter(Boolean))].sort();

  modal({
    title: 'Add a topic',
    subtitle: `It goes onto the course under ${examGroup}, with no week yet.`,
    body: `<div class="form-field">
        <label for="new-topic-title">What is it called?</label>
        <input id="new-topic-title" class="input" maxlength="160" placeholder="Cluastuiscint: Fógra" autocomplete="off">
      </div>
      <div class="form-field">
        <label for="new-topic-category">Category</label>
        <input id="new-topic-category" class="input" maxlength="60" list="plan-categories" placeholder="Oral, Grammar, Aiste…" autocomplete="off">
        <datalist id="plan-categories">${categories.map((name) => `<option value="${escapeHtml(name)}"></option>`).join('')}</datalist>
        <p class="muted small">Only for the colour beside it. Leave it blank if none of them fit.</p>
      </div>
      <div class="form-field">
        <label for="new-topic-group">Part of the exam</label>
        <select id="new-topic-group" class="select">
          ${['Oral', 'Paper 1', 'Paper 2'].map((name) => `<option value="${name}" ${name === examGroup ? 'selected' : ''}>${name}</option>`).join('')}
        </select>
      </div>`,
    footer: `<button class="btn" data-close-modal>Cancel</button>
      <button class="btn primary" id="confirm-add-topic">Add it</button>`,
    onOpen(root) {
      const title = root.querySelector('#new-topic-title');
      title.focus();
      const save = async () => {
        const button = document.getElementById('confirm-add-topic');
        button.disabled = true;
        try {
          await api(`/api/admin/plans/${state.planCourseId}/topics`, {
            method: 'POST',
            body: {
              title: title.value.trim(),
              category: root.querySelector('#new-topic-category').value.trim() || undefined,
              examGroup: root.querySelector('#new-topic-group').value,
            },
          });
          closeModal();
          await refreshPlanTopics();
          showToast('Topic added');
        } catch (error) {
          button.disabled = false;
          showToast(error.message, 'error');
        }
      };
      document.getElementById('confirm-add-topic').addEventListener('click', save);
      // Typing a name and pressing return is the whole job, so let it be.
      title.addEventListener('keydown', (event) => { if (event.key === 'Enter') save(); });
    },
  });
}

/* Removing a topic takes it out of every week it was in, which is a different
   thing from the builder's remove, and worth saying before it happens. */
async function confirmRemoveTopic(topicId) {
  let cost;
  try {
    cost = await api(`/api/admin/plan-topics/${topicId}/cost`);
  } catch (error) {
    showToast(error.message, 'error');
    return;
  }

  const weeks = cost.scheduled === 1 ? 'one week' : `${cost.scheduled} weeks`;
  modal({
    title: `Remove ${cost.title}?`,
    subtitle: cost.scheduled
      ? `It is on the plan in ${weeks}.`
      : 'It is not scheduled in any week.',
    body: cost.done
      ? `<div class="error-banner"><strong>It is ticked off in ${cost.done} week${cost.done === 1 ? '' : 's'}.</strong></div>
         <p class="muted small">Removing it takes it out of ${weeks} and loses the record of having taught it. Export the checklist first if that matters.</p>`
      : cost.scheduled
        ? `<p class="muted small">It comes out of ${weeks} as well as off the course. Nothing has been ticked off, so there is nothing to lose.</p>`
        : '<p class="muted small">It is only in the bank, so nothing on the plan changes.</p>',
    footer: `<button class="btn" data-close-modal>Cancel</button>
      <button class="btn danger" id="confirm-remove-topic">Remove${cost.done ? ` and lose ${cost.done} tick${cost.done === 1 ? '' : 's'}` : ''}</button>`,
    onOpen() {
      document.getElementById('confirm-remove-topic').addEventListener('click', async () => {
        const button = document.getElementById('confirm-remove-topic');
        button.disabled = true;
        try {
          await api(`/api/admin/plan-topics/${topicId}?confirmDone=${cost.done}`, { method: 'DELETE' });
          closeModal();
          await refreshPlanTopics();
          showToast('Topic removed');
        } catch (error) {
          button.disabled = false;
          showToast(error.message, 'error');
        }
      });
    },
  });
}

function bindPlans() {
  document.querySelectorAll('[data-plan-mode]').forEach((tab) => tab.addEventListener('click', async () => {
    state.planMode = tab.dataset.planMode;
    await loadAdmin();
  }));
  /* Only the view that is on screen. All three bind the same rows as draggable,
     so binding all three put two handlers on every drop and sent the week order
     twice, the second time from a DOM the first had already changed. */
  const mode = state.planMode || 'list';
  if (mode === 'build') bindPlanBuilder();
  else if (mode === 'topics') bindPlanTopics();
  else bindPlanChecklist();
  document.querySelectorAll('[data-open-plan]').forEach((button) => button.addEventListener('click', async () => {
    state.planCourseId = button.dataset.openPlan;
    // A search left behind from the last plan would hide everything in this one.
    state.planBankSearch = '';
    await loadAdmin();
  }));
  document.querySelectorAll('[data-import-plan]').forEach((button) => button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await api(`/api/admin/plans/${button.dataset.importPlan}/import`, { method: 'POST', body: {} });
      state.planCourseId = button.dataset.importPlan;
      await loadAdmin();
      showToast('Plan added');
    } catch (error) {
      button.disabled = false;
      showToast(error.message, 'error');
    }
  }));

  document.getElementById('plan-back')?.addEventListener('click', async () => {
    state.planCourseId = null;
    await loadAdmin();
  });
  document.getElementById('plan-export')?.addEventListener('click', () => {
    window.location.href = `/api/admin/plans/${state.planCourseId}/checklist.csv`;
  });
  document.getElementById('plan-remove')?.addEventListener('click', confirmRemovePlan);
}

/* The checklist redraws itself after a drag, the way the builder does. A tick
   does not redraw it at all: refreshPlanCounts updates the numbers in place. */
async function refreshPlanChecklist() {
  const top = window.scrollY;
  const plan = await api(`/api/admin/plans/${state.planCourseId}`).catch(() => null);
  if (!plan) { state.planCourseId = null; await loadAdmin(); return; }
  state.plan = plan;
  const host = document.querySelector('.plan-checklist');
  if (!host) { await loadAdmin(); return; }
  const pct = plan.progress.total ? Math.round((plan.progress.done / plan.progress.total) * 100) : 0;
  host.outerHTML = planChecklistView(plan, pct);
  bindPlanChecklist();
  window.scrollTo({ top });
}

function bindPlanChecklist() {
  /* Ticked one at a time and redrawn in place, so a plan of eighty items does
     not scroll back to the top on every tick. */
  document.querySelectorAll('[data-plan-item]').forEach((box) => box.addEventListener('change', async () => {
    const wanted = box.checked;
    try {
      await api(`/api/admin/plan-items/${box.dataset.planItem}`, { method: 'PATCH', body: { done: wanted } });
      box.closest('.plan-item')?.classList.toggle('is-done', wanted);
      await refreshPlanCounts();
    } catch (error) {
      box.checked = !wanted;
      showToast(error.message, 'error');
    }
  }));

  document.querySelectorAll('[data-plan-week-all]').forEach((button) => button.addEventListener('click', async () => {
    const week = state.plan?.weeks.find((row) => row.id === button.dataset.planWeekAll);
    if (!week) return;
    const done = button.dataset.allDone !== 'true';
    button.disabled = true;
    try {
      for (const item of week.items) {
        if (Boolean(item.doneAt) === done) continue;
        await api(`/api/admin/plan-items/${item.id}`, { method: 'PATCH', body: { done } });
      }
      await refreshPlanChecklist();
    } catch (error) {
      button.disabled = false;
      showToast(error.message, 'error');
    }
  }));

  bindPlanItemDrag(refreshPlanChecklist);
}

/* The counts at the top, without redrawing eighty rows underneath them. */
async function refreshPlanCounts() {
  try {
    const plan = await api(`/api/admin/plans/${state.planCourseId}`);
    state.plan = plan;
    const pct = plan.progress.total ? Math.round((plan.progress.done / plan.progress.total) * 100) : 0;
    document.querySelectorAll('.plan-summary .plan-bar i').forEach((bar) => { bar.style.width = `${pct}%`; });
    const note = document.querySelector('.plan-summary p');
    if (note) note.textContent = `${pct}% of the plan taught`;
    const heading = document.querySelector('.page-header p');
    if (heading) heading.textContent = `${plan.course_title} · ${plan.progress.done} of ${plan.progress.total} covered`;
    plan.weeks.forEach((week) => {
      const card = document.querySelector(`[data-plan-week-all="${week.id}"]`)?.closest('.plan-week');
      if (!card) return;
      const done = week.items.filter((item) => item.doneAt).length;
      const all = done === week.items.length;
      card.classList.toggle('is-done', all);
      const count = card.querySelector('.plan-week-head .muted');
      if (count) count.textContent = `${done} of ${week.items.length}`;
      const button = card.querySelector('[data-plan-week-all]');
      if (button) { button.dataset.allDone = String(all); button.textContent = all ? 'Clear week' : 'Tick the week'; }
    });
  } catch { /* The tick itself is saved; the counts catch up on the next load. */ }
}

async function confirmRemovePlan() {
  const plan = state.plan;
  if (!plan) return;
  const done = plan.progress.done;
  modal({
    title: `Remove ${plan.title}?`,
    subtitle: done ? 'This loses the record of what was taught.' : 'The plan can be added again at any time.',
    body: done
      ? `<div class="error-banner"><strong>${done} item${done === 1 ? '' : 's'} ticked off will be lost.</strong></div>
         <p class="muted small">The plan itself comes back from the file, but which weeks you had covered does not. Export the checklist first if that record matters.</p>`
      : '<p class="muted small">Nothing has been ticked off, so there is nothing to lose. The plan can be brought back in whenever you want it.</p>',
    footer: `<button class="btn" data-close-modal>Cancel</button>
      <button class="btn danger" id="confirm-remove-plan">Remove${done ? ` and lose ${done} tick${done === 1 ? '' : 's'}` : ''}</button>`,
    onOpen() {
      document.getElementById('confirm-remove-plan').addEventListener('click', async () => {
        try {
          await api(`/api/admin/plans/${state.planCourseId}?confirmDone=${done}`, { method: 'DELETE' });
          closeModal();
          state.planCourseId = null;
          await loadAdmin();
          showToast('Plan removed');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

function coursesView() {
  const courses = state.courses || [];
  const body = courses.length
    ? `<div class="cc-grid">${courses.map(courseCard).join('')}</div>`
    : `<div class="feed-empty"><h3>No courses yet</h3><p>${isAdmin()
        ? 'Create one, add a section for each term, then a lesson for each class recording.'
        : 'Your class recordings will appear here once your teacher has added them.'}</p></div>`;

  if (isAdmin()) {
    return `<div class="feed-head">
        <div><h1>Courses</h1><p>Class recordings and the notes that go with them.</p></div>
        <div class="feed-head-actions">
          <button class="btn" id="open-zoom">Import from Zoom</button>
          <button class="btn primary" id="new-course">New course</button>
        </div>
      </div>${body}`;
  }
  return `${studentHeader()}${body}`;
}

/* ---- One course -------------------------------------------------- */

/* The player. An embedded host gets an iframe; a file we hold gets a plain
   <video>, which also lets us put somebody back where they stopped. */
function lessonPlayer(lesson) {
  if (!lesson) return '<div class="lp-empty">Pick a lesson from the list.</div>';
  if (!lesson.video) {
    return `<div class="lp-empty">
      <strong>No recording yet</strong>
      <span>${isAdmin() ? 'Add one by editing this lesson.' : 'This lesson has notes only for now.'}</span>
    </div>`;
  }
  /* Zoom will not play inside another site, so this is a door rather than a
     player: a clear button, and the passcode beside it, because the recording
     asks for one and a student who has not got it reads the link as broken. */
  if (lesson.video.type === 'link') {
    return `<div class="lp-link">
      <span class="lp-link-icon">${svg.video}</span>
      <strong>This class was recorded on Zoom</strong>
      <p>It opens on Zoom in a new tab rather than playing here.</p>
      ${lesson.video.passcode
        ? `<p class="lp-pass">Passcode <code>${escapeHtml(lesson.video.passcode)}</code></p>`
        : ''}
      <a class="btn primary" href="${escapeHtml(lesson.video.src)}" target="_blank" rel="noopener noreferrer">${svg.play} Watch the recording</a>
    </div>`;
  }
  /* A practice lesson is the live classroom's player inside this page. Its
     address is asked for when the lesson is opened, because it names the
     viewer; the frame gets its src from bindCourse. */
  if (lesson.video.type === 'practice') {
    return `<div class="lp-frame lp-practice">
      <iframe id="practice-frame" data-lesson="${lesson.id}" data-ref="${escapeHtml(lesson.video.ref)}" title="${escapeHtml(lesson.title)}"
        allow="microphone; autoplay; fullscreen" allowfullscreen></iframe>
      <div class="lp-practice-wait" id="practice-wait">Opening the practice lesson</div>
    </div>`;
  }
  if (lesson.video.type === 'iframe') {
    return `<div class="lp-frame"><iframe src="${escapeHtml(lesson.video.src)}"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="${escapeHtml(lesson.title)}"></iframe></div>`;
  }
  return `<div class="lp-frame"><video id="lesson-video" controls playsinline preload="metadata"
    src="${escapeHtml(lesson.video.src)}"></video></div>`;
}

/* One lesson in the contents list. A row rather than a single button, because
   for an administrator it carries its own menu, and a button cannot live inside
   a button. For a student it is exactly what it was. */
function lessonRow(lesson, index, active, place = null) {
  const admin = isAdmin();
  return `<div class="ll-row ${active ? 'on' : ''}">
    <button class="ll ${active ? 'on' : ''} ${lesson.completed ? 'done' : ''} ${lesson.published === false ? 'draft' : ''}"
      data-open-lesson="${lesson.id}">
      <span class="ll-tick">${lesson.completed ? svg.tick : `<i>${index}</i>`}</span>
      <span class="ll-copy">
        <strong>${escapeHtml(lesson.title)}</strong>
        <span>${lesson.durationLabel ? escapeHtml(lesson.durationLabel) : ''}${lesson.practice ? `${lesson.durationLabel ? ' · ' : ''}Practice` : ''}${lesson.published === false ? ' · Draft' : ''}</span>
      </span>
    </button>
    ${admin && place ? `<button class="ll-menu" data-lesson-menu="${lesson.id}"
      data-module-id="${place.moduleId}" data-lesson-index="${place.lessonIndex}"
      aria-label="Manage ${escapeHtml(lesson.title)}" title="Manage this lesson">${svg.dots}</button>` : ''}
  </div>`;
}

function courseContents() {
  const course = state.course;
  let number = 0;
  return `<aside class="lc">
    <div class="lc-head">
      <strong>${escapeHtml(course.title)}</strong>
      ${isAdmin() ? '' : `<span>${course.completedCount} of ${course.lessonCount} done</span>
        <div class="cc-bar"><span style="width:${course.percent}%"></span></div>`}
    </div>
    ${course.modules.map((module, moduleIndex) => `<section class="lc-mod ${closedModules().has(module.id) ? 'closed' : ''}" data-module="${module.id}">
      <h4>
        <button type="button" class="lc-toggle" data-toggle-module="${module.id}" aria-expanded="${!closedModules().has(module.id)}"
          aria-label="${closedModules().has(module.id) ? 'Expand' : 'Collapse'} ${escapeHtml(module.title)}">${svg.chevronLeft}</button>
        <span class="lc-mod-title">${escapeHtml(module.title)}</span>
        ${isAdmin() ? `<span class="lc-mod-tools">
          <button class="lc-add" data-add-lesson="${module.id}" title="Add a lesson" aria-label="Add a lesson to ${escapeHtml(module.title)}">+</button>
          <button class="lc-add" data-module-menu="${module.id}" data-module-index="${moduleIndex}"
            title="Manage this section" aria-label="Manage ${escapeHtml(module.title)}">${svg.dots}</button>
        </span>` : ''}
      </h4>
      ${module.lessons.map((lesson, lessonIndex) => lessonRow(
          lesson, (number += 1), lesson.id === state.lessonId,
          { moduleId: module.id, moduleIndex, lessonIndex, lessonCount: module.lessons.length }))
        .join('')
        || '<p class="lc-empty">No lessons in this section yet.</p>'}
    </section>`).join('')}
    ${isAdmin() ? '<button class="btn small lc-newmod" id="add-module">Add a section</button>' : ''}
    ${currentLesson()?.video?.type === 'practice' ? '<section class="pp" id="practice-phrases"><div class="pp-head"><strong>Phrases in this lesson</strong><span>Loading</span></div></section>' : ''}
  </aside>`;
}

/* Which sections are folded away, remembered on this device. */
function closedModules() {
  if (!state.closedModules) {
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem('gg-closed-modules') || '[]'); } catch { saved = []; }
    state.closedModules = new Set(Array.isArray(saved) ? saved : []);
  }
  return state.closedModules;
}
function rememberClosedModules() {
  try { localStorage.setItem('gg-closed-modules', JSON.stringify([...closedModules()])); } catch { /* private window */ }
}

/* The phrases of a practice lesson, beside the player rather than under it.
   Tapping one asks the player (which is its own page in a frame) to practise
   it; the player reports back which are done, and the ticks follow. */
function practicePhrasesCard() {
  const data = state.practiceLesson;
  if (!data) return '';
  const done = new Set(state.practiceProgress?.doneIds || []);
  const active = state.practiceProgress?.activeId || null;
  const fmt = (t) => { const n = Math.max(0, Math.round(Number(t) || 0)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
  return `<div class="pp-head"><strong>Phrases in this lesson</strong><span>${done.size} of ${data.phrases.length} said</span></div>
    <div class="pp-voice"><label>Voice <select id="practice-voice">${(state.practiceVoices || []).map((v) =>
      `<option value="${escapeHtml(v.id)}" ${v.id === (state.practiceVoice || '') ? 'selected' : ''}>${escapeHtml(v.name)}</option>`).join('')}</select></label></div>
    <div class="pp-list">${data.phrases.map((p, i) => `<button type="button" class="pp-row ${done.has(p.id) ? 'done' : ''} ${p.id === active ? 'on' : ''}" data-practise="${escapeHtml(p.id)}">
        <span class="pp-num">${done.has(p.id) ? svg.tick : i + 1}</span>
        <span class="pp-copy"><strong>${escapeHtml(p.irish)}</strong>${p.english ? `<span>${escapeHtml(p.english)}</span>` : ''}</span>
        <span class="pp-time">${fmt(p.at)}</span>
      </button>`).join('')}</div>`;
}
function paintPracticePhrases() {
  const card = document.getElementById('practice-phrases');
  if (!card) return;
  card.innerHTML = practicePhrasesCard();
  card.querySelectorAll('[data-practise]').forEach((button) => button.addEventListener('click', () => {
    const frame = document.getElementById('practice-frame');
    frame?.contentWindow?.postMessage({ source: 'gg-portal', type: 'practise', phraseId: button.dataset.practise }, location.origin);
  }));
  document.getElementById('practice-voice')?.addEventListener('change', (event) => {
    state.practiceVoice = event.target.value;
    // The player reads the voice from this same origin's storage on each replay.
    try { localStorage.setItem('gglive_voice', state.practiceVoice); } catch { /* private window */ }
    const voice = (state.practiceVoices || []).find((v) => v.id === state.practiceVoice);
    if (voice) { try { new Audio(`/api/live/tts?text=${encodeURIComponent(voice.sample)}&voice=${encodeURIComponent(voice.id)}`).play(); } catch { /* no audio */ } }
  });
}
async function loadPracticePhrases(ref) {
  state.practiceProgress = null;
  try {
    state.practiceVoices ||= await api('/api/live/voices');
    try { state.practiceVoice = localStorage.getItem('gglive_voice') || ''; } catch { state.practiceVoice = ''; }
    state.practiceLesson = await api(`/api/live/lessons/${encodeURIComponent(ref)}`);
  } catch (error) {
    const card = document.getElementById('practice-phrases');
    if (card) card.innerHTML = `<div class="pp-head"><strong>Phrases in this lesson</strong><span>${escapeHtml(error.message)}</span></div>`;
    return;
  }
  paintPracticePhrases();
}

function coursePage() {
  const course = state.course;
  if (!course) return '';
  const lesson = currentLesson();
  const lessons = allLessons(course);
  const at = lessons.findIndex((item) => item.id === state.lessonId);
  const next = at >= 0 ? lessons[at + 1] : null;

  return `<div class="cp">
    <div class="cp-top">
      <button class="cp-back" id="back-to-courses">${svg.chevronLeft} All courses</button>
      ${isAdmin() ? `<div class="cp-top-right">
        ${course.published === false ? '<span class="pill">Draft</span>' : ''}
        <button class="btn small" id="course-edit">Edit course</button>
        <button class="btn small" id="course-manage" aria-label="More course actions">${svg.dots}</button>
      </div>` : ''}
    </div>
    <div class="cp-main">
      <div class="cp-stage">
        ${lessonPlayer(lesson)}
        ${lesson ? `<div class="cp-meta">
          <div>
            <h1>${escapeHtml(lesson.title)}</h1>
            <span>${lesson.recordedOn ? `Recorded ${escapeHtml(fmtDate(lesson.recordedOn, { dateStyle: 'medium' }))}` : ''}${lesson.durationLabel ? `${lesson.recordedOn ? ' · ' : ''}${escapeHtml(lesson.durationLabel)}` : ''}</span>
          </div>
          <div class="cp-actions">
            ${isAdmin()
              ? `<button class="btn small" data-edit-lesson="${lesson.id}">Edit lesson</button>
                 <button class="btn small danger" data-delete-lesson="${lesson.id}">Delete</button>`
              : `<button class="btn ${lesson.completed ? 'is-done' : 'primary'}" id="toggle-complete"
                   data-lesson="${lesson.id}" data-done="${lesson.completed}"
                   aria-pressed="${Boolean(lesson.completed)}"
                   title="${lesson.completed ? 'Click to mark as not complete' : 'Mark this lesson complete'}">
                   ${lesson.completed ? `${svg.tick} Completed` : 'Mark as complete'}
                 </button>
                 ${next ? `<button class="btn" data-open-lesson="${next.id}">Next lesson</button>` : ''}`}
          </div>
        </div>
        ${lesson.notes ? `<div class="cp-notes">${escapeHtml(lesson.notes).replace(/\n/g, '<br>')}</div>` : ''}
        ${lesson.attachments?.length ? attachmentsPreview(lesson.attachments.map((item) => ({ ...item, kind: 'file' })), true) : ''}` : ''}
      </div>
      ${courseContents()}
    </div>
  </div>`;
}

/* The practice player reports how many phrases are done. Saying all of them is
   what finishing a practice lesson means, so it ticks itself, the way a
   recording does at ninety percent. Bound once; the frame comes and goes. */
let practiceListening = false;
function listenToPractice() {
  if (practiceListening) return;
  practiceListening = true;
  window.addEventListener('message', async (event) => {
    if (!state.practiceOrigin || event.origin !== state.practiceOrigin) return;
    const msg = event.data;
    if (!msg || msg.source !== 'gglive' || msg.type !== 'progress') return;
    state.practiceProgress = { doneIds: msg.doneIds || [], activeId: msg.activeId || null };
    if (state.practiceLesson) paintPracticePhrases();
    if (!msg.complete) return;
    const lesson = currentLesson();
    if (!lesson || lesson.completed || isAdmin() || !document.getElementById('practice-frame')) return;
    try {
      await api(`/api/student/lessons/${lesson.id}/progress`, { method: 'POST', body: { completed: true } });
    } catch { return; }
    /* Re-read for the tick in the contents list, without touching the frame:
       replacing it would restart the video the student has just finished. */
    const fresh = await api(`/api/student/courses/${state.course.id}`).catch(() => null);
    if (fresh) {
      state.course = fresh.course || fresh;
      document.querySelectorAll('.ll[data-open-lesson]').forEach((row) => {
        if (row.dataset.openLesson === lesson.id) { row.classList.add('done'); row.querySelector('.ll-tick').innerHTML = svg.tick; }
      });
      const button = document.getElementById('toggle-complete');
      if (button) { button.className = 'btn is-done'; button.dataset.done = 'true'; button.innerHTML = `${svg.tick} Completed`; }
      const count = document.querySelector('.lc-head span');
      if (count) count.textContent = `${state.course.completedCount} of ${state.course.lessonCount} done`;
      showToast('Lesson complete');
    }
  });
}

function bindCourse() {
  document.querySelectorAll('[data-open-course]').forEach((card) =>
    card.addEventListener('click', () => openCourse(card.dataset.openCourse)));
  document.getElementById('back-to-courses')?.addEventListener('click', async () => {
    state.course = null;
    state.lessonId = null;
    await loadCourses();
    renderCourseView();
  });
  document.querySelectorAll('[data-open-lesson]').forEach((button) =>
    button.addEventListener('click', () => {
      state.lessonId = button.dataset.openLesson;
      renderCourseView();
      document.querySelector('.cp-stage')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }));

  document.getElementById('toggle-complete')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const done = button.dataset.done === 'true';
    try {
      await api(`/api/student/lessons/${button.dataset.lesson}/progress`, {
        method: 'POST', body: { completed: !done },
      });
    } catch (error) { return showToast(error.message, 'error'); }
    await openCourse(state.course.id, state.lessonId);
    showToast(done ? 'Marked as not complete' : 'Marked as complete');
  });

  document.querySelectorAll('[data-toggle-module]').forEach((button) => button.addEventListener('click', () => {
    const section = button.closest('.lc-mod');
    const id = button.dataset.toggleModule;
    const closed = section.classList.toggle('closed');
    if (closed) closedModules().add(id); else closedModules().delete(id);
    button.setAttribute('aria-expanded', String(!closed));
    rememberClosedModules();
  }));

  const frame = document.getElementById('practice-frame');
  if (frame) {
    if (state.practiceLesson?.id !== frame.dataset.ref) state.practiceLesson = null;
    loadPracticePhrases(frame.dataset.ref);
    const wait = document.getElementById('practice-wait');
    const where = isAdmin()
      ? `/api/admin/lessons/${frame.dataset.lesson}/practice`
      : `/api/student/lessons/${frame.dataset.lesson}/practice`;
    /* The course page is drawn several times as it opens, and each drawing
       would otherwise mint a fresh hand-off. One address per lesson, kept for
       a couple of minutes: well inside the hand-off's life. */
    state.practiceUrls ||= {};
    const kept = state.practiceUrls[frame.dataset.lesson];
    if (!kept || Date.now() - kept.at > 2 * 60 * 1000) {
      state.practiceUrls[frame.dataset.lesson] = { at: Date.now(), address: api(where) };
    }
    state.practiceUrls[frame.dataset.lesson].address.then(({ url }) => {
      state.practiceOrigin = new URL(url, location.origin).origin;
      frame.addEventListener('load', () => wait?.remove(), { once: true });
      frame.src = url;
    }).catch((error) => { if (wait) wait.textContent = error.message; });
    listenToPractice();
  }

  /* Watching most of it is what finishing a lesson means, so it ticks itself.
     The button stays for anybody who wants to mark it early or undo it. */
  const video = document.getElementById('lesson-video');
  if (video) {
    const lesson = currentLesson();
    if (lesson?.lastPositionSeconds > 5) video.currentTime = lesson.lastPositionSeconds;
    video.addEventListener('timeupdate', debounce(async () => {
      if (!video.duration) return;
      const done = video.currentTime / video.duration > 0.9;
      if (done && !currentLesson()?.completed) {
        await api(`/api/student/lessons/${lesson.id}/progress`, {
          method: 'POST', body: { completed: true, positionSeconds: Math.floor(video.currentTime) },
        }).catch(() => {});
        await openCourse(state.course.id, state.lessonId);
      }
    }, 4000));
  }

  if (isAdmin()) bindCourseAdmin();
}

/* ---- Building a course ------------------------------------------- */

function bindCourseAdmin() {
  document.getElementById('new-course')?.addEventListener('click', () => openCourseModal());
  document.getElementById('open-zoom')?.addEventListener('click', openZoomImport);

  // The card menu, on the courses grid.
  document.querySelectorAll('[data-course-menu]').forEach((button) =>
    button.addEventListener('click', (event) => {
      event.stopPropagation(); // The card itself opens the course.
      const course = (state.courses || []).find((row) => row.id === button.dataset.courseMenu);
      if (course) actionMenu(button, courseActions(course));
    }));

  // The same actions from inside the course.
  document.getElementById('course-edit')?.addEventListener('click', () => openCourseModal(state.course));
  document.getElementById('course-manage')?.addEventListener('click', (event) => {
    event.stopPropagation();
    actionMenu(event.currentTarget, courseActions(state.course));
  });

  document.getElementById('add-module')?.addEventListener('click', () => openSectionModal());
  document.querySelectorAll('[data-add-lesson]').forEach((button) =>
    button.addEventListener('click', (event) => { event.stopPropagation(); openLessonModal(button.dataset.addLesson); }));

  // Section menu: rename, move, delete.
  document.querySelectorAll('[data-module-menu]').forEach((button) =>
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      const index = Number(button.dataset.moduleIndex);
      const module = state.course.modules[index];
      const last = state.course.modules.length - 1;
      actionMenu(button, [
        { label: 'Rename section', icon: svg.pencil, run: () => openSectionModal(module) },
        ...(index > 0 ? [{ label: 'Move up', icon: svg.arrowUp, run: () => moveModule(index, -1) }] : []),
        ...(index < last ? [{ label: 'Move down', icon: svg.arrowDown, run: () => moveModule(index, 1) }] : []),
        { separator: true },
        { label: 'Delete section', icon: svg.trash, danger: true, run: () => confirmDeleteSection(module) },
      ]);
    }));

  // Lesson menu, on every row rather than only the one being watched.
  document.querySelectorAll('[data-lesson-menu]').forEach((button) =>
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      const moduleIndex = state.course.modules.findIndex((row) => row.id === button.dataset.moduleId);
      const module = state.course.modules[moduleIndex];
      const lessonIndex = Number(button.dataset.lessonIndex);
      const lesson = module.lessons[lessonIndex];
      const published = lesson.published !== false;
      const others = state.course.modules.filter((row) => row.id !== module.id);
      actionMenu(button, [
        { label: 'Edit lesson', icon: svg.pencil, run: () => openLessonModal(null, lesson) },
        {
          label: published ? 'Unpublish' : 'Publish',
          icon: published ? svg.eyeOff : svg.eye,
          run: () => setLessonPublished(lesson, !published),
        },
        ...(lessonIndex > 0 ? [{ label: 'Move up', icon: svg.arrowUp, run: () => moveLesson(moduleIndex, lessonIndex, -1) }] : []),
        ...(lessonIndex < module.lessons.length - 1
          ? [{ label: 'Move down', icon: svg.arrowDown, run: () => moveLesson(moduleIndex, lessonIndex, 1) }] : []),
        ...(others.length ? [{ label: 'Move to another section…', icon: svg.copy, run: () => openMoveLesson(lesson, module) }] : []),
        { separator: true },
        { label: 'Delete lesson', icon: svg.trash, danger: true, run: () => confirmDeleteLesson(lesson) },
      ]);
    }));

  // The buttons beside the player still work on whatever is open.
  document.querySelectorAll('[data-edit-lesson]').forEach((button) =>
    button.addEventListener('click', () => openLessonModal(null, currentLesson())));
  document.querySelectorAll('[data-delete-lesson]').forEach((button) =>
    button.addEventListener('click', () => confirmDeleteLesson(currentLesson())));
}

/* Naming a section. This used to be window.prompt, which returns false without
   asking anything inside a sandboxed iframe — the section simply never got
   made, with nothing on screen to say why. */
function openSectionModal(module = null) {
  modal({
    title: module ? 'Rename section' : 'Add a section',
    subtitle: 'A section groups the recordings — a term, a module, a theme.',
    body: `<form id="section-form"><div class="form-field"><label>Section name</label>
      <input name="title" required maxlength="200" value="${escapeHtml(module?.title || '')}" placeholder="Term 1: Foundations"></div></form>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="save-section">${module ? 'Save' : 'Add section'}</button>`,
    onOpen() {
      const input = document.querySelector('#section-form input');
      input.focus();
      input.select();
      const save = async () => {
        const title = input.value.trim();
        if (!title) return showToast('Give the section a name.', 'error');
        try {
          if (module) await api(`/api/admin/modules/${module.id}`, { method: 'PATCH', body: { title } });
          else await api(`/api/admin/courses/${state.course.id}/modules`, { method: 'POST', body: { title } });
          closeModal();
          await openCourse(state.course.id, state.lessonId);
          showToast(module ? 'Section renamed' : 'Section added');
        } catch (error) { showToast(error.message, 'error'); }
      };
      document.getElementById('save-section').addEventListener('click', save);
      document.getElementById('section-form').addEventListener('submit', (event) => { event.preventDefault(); save(); });
    },
  });
}

async function confirmDeleteSection(module) {
  let impact;
  try { impact = await api(`/api/admin/modules/${module.id}/impact`); }
  catch (error) { return showToast(error.message, 'error'); }
  const ok = await askConfirm({
    title: `Delete “${module.title}”?`,
    message: impact.lessons
      ? `${impact.lessons} lesson${impact.lessons === 1 ? '' : 's'} and ${impact.progress} record${impact.progress === 1 ? '' : 's'} of students having watched them go with it. This cannot be undone — move the lessons to another section first if you want to keep them.`
      : 'This section is empty, so nothing else goes with it.',
    confirmLabel: 'Delete section', danger: true,
  });
  if (!ok) return;
  try {
    await api(`/api/admin/modules/${module.id}`, { method: 'DELETE' });
    await openCourse(state.course.id);
    showToast('Section deleted');
  } catch (error) { showToast(error.message, 'error'); }
}

async function confirmDeleteLesson(lesson) {
  if (!lesson) return;
  const ok = await askConfirm({
    title: `Delete “${lesson.title}”?`,
    message: 'The recording link and everybody’s record of having watched it go with it. This cannot be undone — to take it off students’ screens without losing it, unpublish it instead.',
    confirmLabel: 'Delete lesson', danger: true,
  });
  if (!ok) return;
  try {
    await api(`/api/admin/lessons/${lesson.id}`, { method: 'DELETE' });
    // Whatever was open may be the thing just deleted, so let the course decide.
    state.lessonId = null;
    await openCourse(state.course.id);
    showToast('Lesson deleted');
  } catch (error) { showToast(error.message, 'error'); }
}

/* Taking one recording off students' screens without deleting it — the usual
   reason being that it was published before it was ready. */
async function setLessonPublished(lesson, published) {
  try {
    await api(`/api/admin/lessons/${lesson.id}`, { method: 'PATCH', body: { title: lesson.title, published } });
    await openCourse(state.course.id, state.lessonId);
    showToast(published ? 'Lesson published' : 'Lesson hidden from students');
  } catch (error) { showToast(error.message, 'error'); }
}

/* Order.
   ------------------------------------------------------------------
   The whole shape of the course is sent each time rather than a single move,
   which is what the server's order route already expected and nothing had ever
   called. Rearranging locally first means the list is only ever saved in a
   state we have actually drawn. */
function currentOrder() {
  return state.course.modules.map((module) => ({
    id: module.id,
    lessons: module.lessons.map((lesson) => lesson.id),
  }));
}

async function saveOrder(modules) {
  try {
    await api(`/api/admin/courses/${state.course.id}/order`, { method: 'PUT', body: { modules } });
    await openCourse(state.course.id, state.lessonId);
  } catch (error) { showToast(error.message, 'error'); }
}

async function moveModule(index, by) {
  const modules = currentOrder();
  const target = index + by;
  if (target < 0 || target >= modules.length) return;
  [modules[index], modules[target]] = [modules[target], modules[index]];
  await saveOrder(modules);
}

async function moveLesson(moduleIndex, lessonIndex, by) {
  const modules = currentOrder();
  const lessons = modules[moduleIndex].lessons;
  const target = lessonIndex + by;
  if (target < 0 || target >= lessons.length) return;
  [lessons[lessonIndex], lessons[target]] = [lessons[target], lessons[lessonIndex]];
  await saveOrder(modules);
}

/* Moving a lesson to a different section. It goes to the end of wherever it
   lands, which is nearly always where a recording being filed belongs; from
   there it can be nudged up. */
function openMoveLesson(lesson, from) {
  const others = state.course.modules.filter((row) => row.id !== from.id);
  modal({
    title: 'Move to another section',
    subtitle: `“${lesson.title}” is in ${from.title}.`,
    body: `<form id="move-form"><div class="form-field"><label>Move it to</label>
      <select name="moduleId">${others.map((row) => `<option value="${row.id}">${escapeHtml(row.title)}</option>`).join('')}</select>
      <p class="muted small">It goes to the end of that section. Nobody’s record of having watched it is affected.</p>
    </div></form>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="save-move">Move lesson</button>`,
    onOpen() {
      document.getElementById('save-move').addEventListener('click', async () => {
        const to = document.querySelector('#move-form select').value;
        const modules = currentOrder();
        for (const module of modules) module.lessons = module.lessons.filter((id) => id !== lesson.id);
        modules.find((module) => module.id === to)?.lessons.push(lesson.id);
        closeModal();
        await saveOrder(modules);
        showToast('Lesson moved');
      });
    },
  });
}

/* The cover photo for a course, in the same uploader the rest of the app uses.
   A course without one falls back to its initials on a tint rather than a photo
   somebody has to find, so this is genuinely optional. */
function coverField(current = '') {
  return `<input type="hidden" name="coverUrl" id="cover-url" value="${escapeHtml(current)}">
    <div class="cover-field" id="cover-field">
      <div class="cover-preview ${current ? 'has-image' : ''}" id="cover-preview"
        ${current ? `style="background-image:url('${escapeHtml(current)}')"` : ''}></div>
      <div class="fu-zone cover-zone">
        <input class="fu-input" type="file" id="cover-input" accept="image/png,image/jpeg,image/webp">
        <span class="fu-icon">${svg.upload || ''}</span>
        <span class="fu-lead"><b>Click to upload</b> or drag a photo here</span>
        <span class="fu-hint">PNG, JPG or WEBP. Landscape works best.</span>
      </div>
      ${current ? '<button type="button" class="btn subtle small" id="cover-clear">Remove photo</button>' : ''}
    </div>`;
}

function bindCoverField() {
  const input = document.getElementById('cover-input');
  const zone = input?.closest('.fu-zone');
  if (!input) return;
  const preview = document.getElementById('cover-preview');
  const hidden = document.getElementById('cover-url');

  const send = async (file) => {
    if (!file) return;
    if (!/^image\//.test(file.type)) return showToast('Choose an image file.', 'error');
    const form = new FormData();
    form.append('files', file);
    zone.classList.add('is-busy');
    try {
      const uploaded = await api('/api/admin/uploads', { method: 'POST', body: form });
      const url = uploaded.files?.[0]?.url;
      if (!url) throw new Error('The upload did not come back.');
      hidden.value = url;
      preview.style.backgroundImage = `url('${url}')`;
      preview.classList.add('has-image');
    } catch (error) { showToast(error.message, 'error'); }
    finally { zone.classList.remove('is-busy'); }
  };

  input.addEventListener('change', () => send(input.files?.[0]));
  ['dragenter', 'dragover'].forEach((type) => zone.addEventListener(type, (event) => {
    event.preventDefault(); zone.classList.add('is-over');
  }));
  ['dragleave', 'drop'].forEach((type) => zone.addEventListener(type, () => zone.classList.remove('is-over')));
  zone.addEventListener('drop', (event) => { event.preventDefault(); send(event.dataTransfer?.files?.[0]); });
  document.getElementById('cover-clear')?.addEventListener('click', () => {
    hidden.value = '';
    preview.style.backgroundImage = '';
    preview.classList.remove('has-image');
  });
}

/* Managing a course.
   ------------------------------------------------------------------
   Everything the server could already do to a course had no way of being asked
   for: the settings dialog existed but nothing ever opened it with a course in
   hand, so a course, once made, could not be renamed, unpublished, copied or
   removed. This is that menu, on the card and again on the course itself.

   A small popover rather than a dialog, because these are one-click actions and
   a modal for "unpublish" is a modal too many. */
function actionMenu(anchorElement, items) {
  document.querySelectorAll('.pop-menu').forEach((open) => open.remove());
  const menu = document.createElement('div');
  menu.className = 'pop-menu';
  menu.innerHTML = items.map((item, index) => (item.separator
    ? '<hr>'
    : `<button type="button" class="pop-item ${item.danger ? 'is-danger' : ''}" data-index="${index}">
        ${item.icon || ''}<span>${escapeHtml(item.label)}</span>
      </button>`)).join('');
  document.body.append(menu);

  /* Positioned against the button, then nudged back on screen if it would hang
     off the bottom or the right — a menu on the last card in a row would
     otherwise open into nowhere. */
  const box = anchorElement.getBoundingClientRect();
  const width = menu.offsetWidth;
  const height = menu.offsetHeight;
  const left = Math.min(box.left, window.innerWidth - width - 12);
  const top = box.bottom + height + 12 > window.innerHeight
    ? Math.max(12, box.top - height - 6)
    : box.bottom + 6;
  menu.style.left = `${Math.max(12, left)}px`;
  menu.style.top = `${top}px`;

  menu.querySelectorAll('.pop-item').forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    menu.remove();
    items[Number(button.dataset.index)].run?.();
  }));

  const close = () => { menu.remove(); document.removeEventListener('click', close); };
  // Deferred, or the click that opened it closes it again.
  setTimeout(() => document.addEventListener('click', close), 0);
  document.addEventListener('keydown', function escape(event) {
    if (event.key !== 'Escape') return;
    close();
    document.removeEventListener('keydown', escape);
  });
}

/** The management actions for one course, used from the card and the course page. */
function courseActions(course) {
  const published = course.published !== false;
  return [
    { label: 'Edit course', icon: svg.pencil, run: () => openCourseModal(course) },
    {
      label: published ? 'Unpublish' : 'Publish',
      icon: published ? svg.eyeOff : svg.eye,
      run: () => setCoursePublished(course, !published),
    },
    { label: 'Duplicate', icon: svg.copy, run: () => duplicateCourse(course) },
    { separator: true },
    { label: 'Delete course', icon: svg.trash, danger: true, run: () => confirmDeleteCourse(course) },
  ];
}

/* Unpublishing is the reversible one, so it happens on the spot and says what it
   did. It is also how a past course is put away without losing it. */
async function setCoursePublished(course, published) {
  try {
    await api(`/api/admin/courses/${course.id}`, { method: 'PATCH', body: { published } });
    await refreshCourses(course.id);
    showToast(published ? 'Course published' : 'Course hidden from students');
  } catch (error) { showToast(error.message, 'error'); }
}

/* Copying is how last year's course is run again. The copy arrives unpublished
   and enrolled in nothing, and we open it, because the next thing anybody wants
   is to change the dates in it. */
async function duplicateCourse(course) {
  try {
    const copy = await api(`/api/admin/courses/${course.id}/duplicate`, { method: 'POST', body: {} });
    await loadCourses();
    await openCourse(copy.id);
    showToast('Copied. The copy is a draft until you publish it.');
  } catch (error) { showToast(error.message, 'error'); }
}

async function confirmDeleteCourse(course) {
  let impact;
  try { impact = await api(`/api/admin/courses/${course.id}/impact`); }
  catch (error) { return showToast(error.message, 'error'); }
  const ok = await askConfirm({
    title: `Delete “${course.title}”?`,
    message: `${impact.lessons} lesson${impact.lessons === 1 ? '' : 's'} and ${impact.progress} record${impact.progress === 1 ? '' : 's'} of students having watched them go with it. This cannot be undone — to put a finished course away without losing it, unpublish it instead.`,
    confirmLabel: 'Delete course', danger: true,
  });
  if (!ok) return;
  try {
    await api(`/api/admin/courses/${course.id}`, { method: 'DELETE' });
    // Back to the list: the thing that was being looked at is gone.
    state.course = null;
    state.lessonId = null;
    await loadCourses();
    renderCourseView();
    showToast('Course deleted');
  } catch (error) { showToast(error.message, 'error'); }
}

/** Reload the list, and the open course too if it is the one that changed. */
async function refreshCourses(courseId = null) {
  await loadCourses();
  if (state.course && (!courseId || state.course.id === courseId)) await openCourse(state.course.id, state.lessonId);
  else renderCourseView();
}

function openCourseModal(course = null) {
  const classes = state.classes || [];
  modal({
    title: course ? 'Course settings' : 'New course',
    subtitle: 'A course holds sections, and a section holds the class recordings.',
    body: `<form id="course-form">
      <div class="form-field"><label>Title</label><input name="title" required value="${escapeHtml(course?.title || '')}" placeholder="Irish for Primary Teaching"></div>
      <div class="form-field"><label>Description</label><textarea name="description" rows="3">${escapeHtml(course?.description || '')}</textarea></div>
      <div class="form-field"><label>Cover photo</label>
        ${coverField(course?.cover_url || '')}
      </div>
      <div class="form-field"><label>Who sees it</label>
        <label class="check-row"><input type="checkbox" name="openToAll" id="course-open-all" ${course?.open_to_all ? 'checked' : ''}> Every class, including ones added later</label>
        <div class="class-picker ${course?.open_to_all ? 'is-off' : ''}" id="course-classes">
          ${classes.length
            ? classes.map((row) => `<label class="check-row"><input type="checkbox" name="classIds" value="${row.id}" ${(course?.classes || []).some((c) => c.id === row.id) ? 'checked' : ''}> ${escapeHtml(classLabel(row))}</label>`).join('')
            : '<p class="muted small">No classes yet.</p>'}
        </div>
      </div>
      <label class="check-row"><input type="checkbox" name="published" ${course?.published ? 'checked' : ''}> Visible to students</label>
    </form>`,
    footer: `<button class="btn" data-close-modal>Cancel</button>${course ? `<button class="btn danger" id="delete-course">Delete</button>` : ''}<button class="btn primary" id="save-course">${course ? 'Save' : 'Create course'}</button>`,
    onOpen() {
      // Picking classes is meaningless while the course is open to everybody.
      const openAll = document.getElementById('course-open-all');
      const picker = document.getElementById('course-classes');
      openAll?.addEventListener('change', () => picker.classList.toggle('is-off', openAll.checked));
      bindCoverField();
      document.getElementById('save-course').addEventListener('click', async () => {
        const form = document.getElementById('course-form');
        const data = new FormData(form);
        const body = {
          title: String(data.get('title') || '').trim(),
          description: String(data.get('description') || '').trim(),
          openToAll: form.openToAll.checked,
          classIds: form.openToAll.checked ? [] : data.getAll('classIds'),
          coverUrl: String(data.get('coverUrl') || '').trim() || null,
          published: form.published.checked,
        };
        if (!body.title) return showToast('Give the course a title.', 'error');
        try {
          if (course) await api(`/api/admin/courses/${course.id}`, { method: 'PATCH', body });
          else await api('/api/admin/courses', { method: 'POST', body });
          closeModal();
          await loadCourses();
          if (course) await openCourse(course.id, state.lessonId); else renderCourseView();
          showToast(course ? 'Course saved' : 'Course created');
        } catch (error) { showToast(error.message, 'error'); }
      });
      document.getElementById('delete-course')?.addEventListener('click', async () => {
        let impact;
        try { impact = await api(`/api/admin/courses/${course.id}/impact`); }
        catch (error) { return showToast(error.message, 'error'); }
        const ok = await askConfirm({
          title: `Delete “${course.title}”?`,
          message: `${impact.lessons} lesson${impact.lessons === 1 ? '' : 's'} and ${impact.progress} record${impact.progress === 1 ? '' : 's'} of students having watched them go with it. This cannot be undone.`,
          confirmLabel: 'Delete course', danger: true,
        });
        if (!ok) return;
        try {
          await api(`/api/admin/courses/${course.id}`, { method: 'DELETE' });
          closeModal();
          state.course = null;
          await loadCourses();
          renderCourseView();
          showToast('Course deleted');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

/* ---- Importing from Zoom ----------------------------------------- */

/* Every recording on the Zoom account, and nothing acts on any of them without
   being told to. A Zoom account holds one-to-ones, test calls and meetings that
   have no business on a class portal, so the list is a list and the Import
   button is the decision. */
async function openZoomImport() {
  let status;
  try { status = await api('/api/admin/zoom/status'); }
  catch (error) { return showToast(error.message, 'error'); }

  if (!status.zoom) {
    return modal({
      title: 'Import from Zoom',
      subtitle: 'Not connected yet.',
      body: `<div class="zi-setup">
        <p>The Zoom account is not connected yet. Under <strong>Settings</strong>, the <em>Zoom account</em> card takes the Account ID, Client ID and Client Secret of a Server-to-Server OAuth app from marketplace.zoom.us, and lists the scopes it needs.</p>
        <p class="muted small">With the account connected, a recording is linked straight to Zoom's own share page with its passcode. Add a Bunny Stream library (<code>BUNNY_LIBRARY_ID</code> and <code>BUNNY_API_KEY</code>) and recordings are moved into the portal's own player instead.</p>
      </div>`,
      footer: '<button class="btn primary" data-close-modal>Close</button>',
    });
  }

  modal({
    title: 'Import from Zoom',
    subtitle: !status.bunny
      ? 'Recordings are linked to Zoom\u2019s own share page, passcode included. Add a Bunny Stream library to move them into the portal\u2019s player.'
      : status.signedPlayback
        ? 'Playback links are signed, so a forwarded link will not work.'
        : 'Playback is unsigned: add BUNNY_TOKEN_KEY to lock links to your students.',
    wide: true,
    body: '<div id="zi-body"><p class="muted small">Asking Zoom what is there…</p></div>',
    footer: '<button class="btn" data-close-modal>Close</button><button class="btn" id="zi-sweep">Run automatic import</button>',
    onOpen() {
      document.getElementById('zi-sweep').addEventListener('click', async () => {
        try {
          const result = await api('/api/admin/zoom/sweep', { method: 'POST' });
          showToast(result.imported ? `Imported ${result.imported}` : (result.reason || 'Nothing to import'));
          renderZoomList();
        } catch (error) { showToast(error.message, 'error'); }
      });
      renderZoomList();
    },
  });
}

async function renderZoomList() {
  const holder = document.getElementById('zi-body');
  if (!holder) return;
  let data;
  try { data = await api('/api/admin/zoom/recordings?months=3'); }
  catch (error) { holder.innerHTML = `<p class="muted small">${escapeHtml(error.message)}</p>`; return; }

  // Every section of every course, so a recording can be dropped straight in.
  const sections = [];
  for (const course of state.courses || []) {
    const detail = await api(`/api/admin/courses/${course.id}`).catch(() => null);
    for (const module of detail?.modules || []) sections.push({ id: module.id, label: `${course.title} · ${module.title}` });
  }

  const picker = (id, selected) => `<select class="select compact" data-zi-module="${id}">
    <option value="">Choose a section…</option>
    ${sections.map((section) => `<option value="${section.id}" ${section.id === selected ? 'selected' : ''}>${escapeHtml(section.label)}</option>`).join('')}
  </select>`;

  holder.innerHTML = `
    ${data.recordings.length ? `<div class="zi-list">${data.recordings.map((recording) => {
      const done = recording.importStatus === 'done';
      return `<article class="zi-row ${done ? 'is-done' : ''}">
        <div class="zi-copy">
          <strong>${escapeHtml(recording.topic || 'Untitled meeting')}</strong>
          <span>${escapeHtml(fmtDate(recording.startedAt, { dateStyle: 'medium', time: true }))} · ${Math.round((recording.durationSeconds || 0) / 60)} min · ${(recording.fileSize / 1024 / 1024).toFixed(0)}MB
            ${recording.autoImport ? ' · <b>imports automatically</b>' : ''}</span>
          ${recording.error ? `<span class="zi-err">${escapeHtml(recording.error)}</span>` : ''}
        </div>
        ${done
          ? '<span class="zi-badge">Imported</span>'
          : `${picker(recording.fileId, recording.targetModuleId)}
             <button class="btn small primary" data-zi-import="${recording.fileId}" data-uuid="${escapeHtml(recording.uuid)}">Import</button>`}
      </article>`;
    }).join('')}</div>` : '<p class="muted small">No recordings on the account in the last three months.</p>'}

    <div class="section-title">Import automatically</div>
    <p class="muted small">A recurring webinar keeps the same id every week. Name one here and its recordings come across on their own — everything else stays in the list above until you say so.</p>
    ${data.sources.length ? `<div class="zi-rules">${data.sources.map((source) => `<div class="zi-rule">
      <strong>${escapeHtml(source.label || source.zoom_id)}</strong>
      <span class="muted small">${escapeHtml(source.zoom_id)}${source.class_label ? ` · ${escapeHtml(source.class_label)}` : ''}${source.module_title ? ` → ${escapeHtml(source.course_title)} · ${escapeHtml(source.module_title)}` : ' → no section chosen'}</span>
      <span class="pill ${source.auto_import ? 'green' : ''}">${source.auto_import ? (source.auto_publish ? 'Automatic, published' : 'Automatic, as a draft') : 'Manual only'}</span>
      <button class="btn small danger" data-zi-forget="${source.id}">Remove</button>
    </div>`).join('')}</div>` : ''}
    <form id="zi-rule-form" class="zi-newrule">
      <select name="classId" class="select compact" id="zi-rule-class"><option value="">Which class is this webinar?</option>${(data.classes || []).map((k) => `<option value="${k.id}" data-zoom="${escapeHtml(k.zoomId || '')}">${escapeHtml(k.label)}${k.active ? '' : ' (not active)'}</option>`).join('')}</select>
      <input name="zoomId" placeholder="Webinar or meeting id" required>
      <input name="label" placeholder="What it is, e.g. Monday class">
      ${picker('new', '')}
      <label class="check-row"><input type="checkbox" name="autoImport"> Bring new recordings across on their own</label>
      <label class="check-row"><input type="checkbox" name="autoPublish"> Publish them on arrival, titled with the class date</label>
      <button type="button" class="btn small" id="zi-save-rule">Save</button>
    </form>`;

  /* Picking the class fills in its webinar id and narrows the sections to
     the courses that class is enrolled in, so a recording cannot be sent
     where its students would never see it. */
  const ruleClass = holder.querySelector('#zi-rule-class');
  ruleClass?.addEventListener('change', () => {
    const form = document.getElementById('zi-rule-form');
    const option = ruleClass.selectedOptions[0];
    if (option?.dataset.zoom) form.zoomId.value = option.dataset.zoom;
    const classId = ruleClass.value;
    const allowed = classId ? new Set((state.courses || []).filter((c) => c.class_id === classId || (c.classes || []).some((k) => k.id === classId)).map((c) => c.title)) : null;
    const select = holder.querySelector('[data-zi-module="new"]');
    [...select.options].forEach((o) => { if (!o.value) return; const courseTitle = o.textContent.split(' · ')[0]; o.hidden = Boolean(allowed) && !allowed.has(courseTitle); });
    if (select.selectedOptions[0]?.hidden) select.value = '';
  });

  holder.querySelectorAll('[data-zi-import]').forEach((button) => button.addEventListener('click', async () => {
    const moduleId = holder.querySelector(`[data-zi-module="${button.dataset.ziImport}"]`)?.value;
    if (!moduleId) return showToast('Choose the section it belongs in first.', 'error');
    button.disabled = true;
    button.textContent = 'Importing…';
    try {
      await api('/api/admin/zoom/import', {
        method: 'POST',
        body: { uuid: button.dataset.uuid, fileId: button.dataset.ziImport, moduleId },
      });
      showToast('Imported as a draft lesson — check the title before publishing it');
      renderZoomList();
    } catch (error) {
      showToast(error.message, 'error');
      button.disabled = false;
      button.textContent = 'Import';
    }
  }));

  holder.querySelector('#zi-save-rule')?.addEventListener('click', async () => {
    const form = document.getElementById('zi-rule-form');
    const data2 = new FormData(form);
    const body = {
      zoomId: String(data2.get('zoomId') || '').trim(),
      label: String(data2.get('label') || '').trim(),
      moduleId: holder.querySelector('[data-zi-module="new"]')?.value || null,
      classId: String(data2.get('classId') || '') || null,
      autoImport: form.autoImport.checked,
      autoPublish: form.autoPublish.checked,
    };
    if (!body.zoomId) return showToast('Give the webinar id.', 'error');
    try {
      await api('/api/admin/zoom/sources', { method: 'PUT', body });
      showToast('Saved');
      renderZoomList();
    } catch (error) { showToast(error.message, 'error'); }
  });

  holder.querySelectorAll('[data-zi-forget]').forEach((button) => button.addEventListener('click', async () => {
    try {
      await api(`/api/admin/zoom/sources/${button.dataset.ziForget}`, { method: 'DELETE' });
      renderZoomList();
    } catch (error) { showToast(error.message, 'error'); }
  }));
}

/* Adding a recording. The host is chosen and the link pasted; whole URLs and
   bare ids both work, because nobody should have to know which one their host
   wants. */
/* Which host a pasted link belongs to. The same rules as the server's
   detectVideoProvider, kept here so the dropdown can fill itself in as somebody
   types rather than only finding out when they save. */
function detectVideoHost(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  let host = '';
  try { host = new URL(raw).hostname.toLowerCase(); } catch { host = ''; }
  if (/(^|\.)zoom\.us$/.test(host)) return 'zoom';
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return 'youtube';
  if (/(^|\.)loom\.com$/.test(host)) return 'loom';
  if (/(^|\.)mediadelivery\.net$/.test(host)) return 'bunny';
  if (raw.startsWith('/uploads/') || /\.(mp4|m4v|webm|mov)(\?|$)/i.test(raw)) return 'mp4';
  return null;
}

function openLessonModal(moduleId, lesson = null) {
  const providers = [
    ['bunny', 'Bunny Stream'],
    ['youtube', 'YouTube'],
    ['loom', 'Loom'],
    ['zoom', 'Zoom recording'],
    ['mp4', 'A file on this server'],
    ['practice', 'Practice lesson, from the studio'],
  ];
  const minutes = lesson?.durationSeconds ? Math.round(lesson.durationSeconds / 60) : '';
  modal({
    title: lesson ? 'Edit lesson' : 'New lesson',
    wide: true,
    body: `<form id="lesson-form">
      <div class="form-field"><label>Title</label><input name="title" required value="${escapeHtml(lesson?.title || '')}" placeholder="Week 1: An aimsir chaite"></div>
      <div class="form-row">
        <div class="form-field"><label>Recording host</label>
          <select name="videoProvider">
            <option value="">No recording yet</option>
            ${providers.map(([value, label]) => `<option value="${value}" ${lesson?.videoProvider === value ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </div>
        <div class="form-field"><label>Length in minutes</label><input name="minutes" type="number" min="0" value="${minutes}"></div>
        <div class="form-field"><label>Recorded on</label><input name="recordedOn" type="date" value="${lesson?.recordedOn ? String(lesson.recordedOn).slice(0, 10) : ''}"></div>
      </div>
      <div class="form-field" id="lesson-practice-field" ${lesson?.videoProvider === 'practice' ? '' : 'hidden'}>
        <label>Practice lesson</label>
        <select name="practiceLesson"><option value="">Looking in the studio</option></select>
        <p class="muted small">A video with phrases the student says aloud, built in the studio. The student sees it here, in this course, with a mic under the video. <button type="button" class="btn small" id="open-studio">Open the studio</button></p>
      </div>
      <div class="form-field" id="lesson-link-field" ${lesson?.videoProvider === 'practice' ? 'hidden' : ''}><label>Link or id</label>
        <input name="video" value="${escapeHtml(lesson?.videoProvider === 'practice' ? '' : (lesson?.videoRef || ''))}" placeholder="Paste the share link">
        <p class="muted small">A whole link or a bare id, whichever you have. A Zoom recording opens on Zoom rather than playing here — Zoom does not allow its recordings to play inside another site — so students get a button that takes them to it.</p>
      </div>
      <div class="form-field" id="lesson-passcode-field" ${lesson?.videoProvider === 'zoom' ? '' : 'hidden'}>
        <label>Zoom passcode</label>
        <input name="videoPasscode" maxlength="60" value="${escapeHtml(lesson?.videoPasscode || '')}" placeholder="e.g. 8Xk?2wQz">
        <p class="muted small">Zoom shows this beside the share link. Without it the recording asks students for a passcode nobody gave them.</p>
      </div>
      <div class="form-field"><label>Notes</label><textarea name="notes" rows="5" placeholder="What this class covered, and anything to do before the next one.">${escapeHtml(lesson?.notes || '')}</textarea></div>
      <label class="check-row"><input type="checkbox" name="published" ${lesson === null || lesson.published ? 'checked' : ''}> Visible to students</label>
    </form>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="save-lesson">${lesson ? 'Save lesson' : 'Add lesson'}</button>`,
    onOpen() {
      const providerPick = document.querySelector('#lesson-form [name="videoProvider"]');
      const linkBox = document.querySelector('#lesson-form [name="video"]');
      const passcodeField = document.getElementById('lesson-passcode-field');
      const practiceField = document.getElementById('lesson-practice-field');
      const linkField = document.getElementById('lesson-link-field');
      const practicePick = document.querySelector('#lesson-form [name="practiceLesson"]');
      let studioLoaded = false;
      /* The studio's lessons, fetched the first time they are wanted rather than
         for every lesson edited, most of which are recordings. */
      const loadStudio = async () => {
        if (studioLoaded) return;
        studioLoaded = true;
        try {
          const { lessons } = await api('/api/admin/live/practice-lessons');
          const current = lesson?.videoProvider === 'practice' ? lesson.videoRef : '';
          practicePick.innerHTML = `<option value="">Choose a lesson</option>${(lessons || []).map((item) =>
            `<option value="${escapeHtml(item.id)}" ${item.id === current ? 'selected' : ''}>${escapeHtml(item.title)}${item.course ? ` (${escapeHtml(item.course)})` : ''} · ${item.phrases} phrase${item.phrases === 1 ? '' : 's'}</option>`).join('')}`;
          if (!(lessons || []).length) practicePick.innerHTML = '<option value="">Nothing in the studio yet</option>';
        } catch (error) {
          practicePick.innerHTML = `<option value="">${escapeHtml(error.message)}</option>`;
        }
      };
      const syncPasscode = () => {
        passcodeField.hidden = providerPick.value !== 'zoom';
        const practice = providerPick.value === 'practice';
        practiceField.hidden = !practice;
        linkField.hidden = practice;
        if (practice) loadStudio();
      };
      providerPick?.addEventListener('change', syncPasscode);
      if (lesson?.videoProvider === 'practice') loadStudio();
      document.getElementById('open-studio')?.addEventListener('click', async () => {
        closeModal();
        state.liveTab = 'studio'; state.view = 'live';
        await renderAdmin();
      });

      /* The host is read off the link as it is pasted, so the dropdown shows
         what will be saved rather than the person having to tell the software
         what the URL already says. Leaving it unset used to throw the link away
         without a word. */
      const readHost = () => {
        const link = linkBox.value.trim();
        if (!link) return;
        const host = detectVideoHost(link);
        if (host && !providerPick.value) {
          providerPick.value = host;
          syncPasscode();
        }
      };
      linkBox?.addEventListener('input', readHost);
      linkBox?.addEventListener('paste', () => setTimeout(readHost, 0));
      document.getElementById('save-lesson').addEventListener('click', async () => {
        const form = document.getElementById('lesson-form');
        const data = new FormData(form);
        const body = {
          title: String(data.get('title') || '').trim(),
          notes: String(data.get('notes') || '').trim(),
          videoProvider: data.get('videoProvider') || null,
          video: data.get('videoProvider') === 'practice'
            ? (String(data.get('practiceLesson') || '').trim() || null)
            : (String(data.get('video') || '').trim() || null),
          durationSeconds: data.get('minutes') ? Number(data.get('minutes')) * 60 : null,
          recordedOn: data.get('recordedOn') || null,
          videoPasscode: String(data.get('videoPasscode') || '').trim() || null,
          published: form.published.checked,
        };
        if (!body.title) return showToast('Give the lesson a title.', 'error');
        if (body.videoProvider === 'practice' && !body.video) return showToast('Choose which studio lesson this is.', 'error');
        try {
          if (lesson) await api(`/api/admin/lessons/${lesson.id}`, { method: 'PATCH', body });
          else await api(`/api/admin/modules/${moduleId}/lessons`, { method: 'POST', body });
          closeModal();
          await openCourse(state.course.id, lesson ? state.lessonId : null);
          showToast(lesson ? 'Lesson saved' : 'Lesson added');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

/* ------------------------------------------------------------------
   The class feed.

   One implementation serves both sides. The administrator gets moderation,
   scheduling and file attachments; everything else — the composer, categories,
   likes, comments, GIFs — is identical, because a teacher posting to their own
   class is doing the same thing a student is.
   ------------------------------------------------------------------ */

const AVATAR_COLOURS = ['#3f922c', '#1570ef', '#dc6803', '#6938ef', '#e04f16', '#0086c9', '#ba24d5'];

/* Must match REACTIONS in src/community.js — the server rejects anything else. */
const REACTIONS = ['👍', '❤️', '🎉', '😂', '😮', '🙏', '💪', '🤔'];

/* The reactions already on something, plus the button that adds another. A
   reaction nobody has used yet is not shown: a row of eight grey zeroes reads as
   a chore, and the same row with two live counts on it reads as a room. */
/* Bold and italics, without ever putting somebody's HTML on the page.
   ------------------------------------------------------------------
   The order here is the whole safety argument. Everything is escaped first, so
   whatever anybody typed is already inert text by the time this looks at it;
   only then are the two markers turned into tags. There is no path by which a
   `<script>` in a comment becomes a script, because by the time bolding happens
   it is already the four characters &lt;s and so on.

   Two markers and no more. A board is people writing to each other, not a
   document, and every additional piece of syntax is another thing that turns out
   to have been typed by accident.

   `**` is matched before `*`, or bold would be read as italics wrapping an
   empty string. Neither crosses a line break, so a stray asterisk at the end of
   one paragraph cannot italicise everything down to the next one. */
function richText(value) {
  return escapeHtml(String(value ?? ''))
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/\n/g, '<br>');
}

/* Corrections, made plain for a student: each sentence they wrote with the
   slips marked, then the sentence put right with the changes picked out. The
   text is the teacher's usual shape: a quoted original line, the corrected line
   with **the changes** in bold, pairs parted by blank lines. Anything else (a
   note, "No Irish corrections needed.") is shown as it is. */
function parseCorrections(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const quoted = (l) => /^\s*["\u201c\u201e]/.test(l);
  const unquote = (l) => l.trim().replace(/^["\u201c\u201d\u201e]+/, '').replace(/["\u201c\u201d]+$/, '').trim();
  const out = [];
  let i = 0;
  while (i < lines.length) {
    if (!lines[i].trim()) { i++; continue; }
    if (quoted(lines[i]) && i + 1 < lines.length && lines[i + 1].trim()) {
      out.push({ kind: 'pair', original: unquote(lines[i]), corrected: lines[i + 1].trim() });
      i += 2; continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !quoted(lines[i])) { buf.push(lines[i].trim()); i++; }
    if (buf.length) out.push({ kind: 'note', text: buf.join('\n') }); else i++;
  }
  return out;
}
function correctionTokens(corrected) {
  const toks = []; let bold = false;
  for (const part of corrected.split(/(\*\*)/)) {
    if (part === '**') { bold = !bold; continue; }
    for (const w of part.split(/\s+/).filter(Boolean)) toks.push({ text: w, bold });
  }
  return toks;
}
/* Which words of the original are not in the corrected line: longest common subsequence. */
function correctionSlips(original, corrected) {
  const norm = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}'\u2019-]/gu, '');
  const a = original.map(norm), b = corrected.map(norm);
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] && a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const keep = new Set(); let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] && a[i] === b[j]) { keep.add(i); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  return original.map((_, k) => !keep.has(k));
}
function correctionLine(words, marks, tone) {
  return `<p class="corr-line">${words.map((w, k) => marks[k] ? `<mark class="corr-${tone}">${escapeHtml(w)}</mark>` : escapeHtml(w)).join(' ')}</p>`;
}
function correctionsHtml(text, compact = false) {
  const items = parseCorrections(text);
  if (!items.length) return '';
  let n = 0;
  return `<ul class="corr-list ${compact ? 'compact' : ''}">${items.map((it) => {
    if (it.kind === 'note') return `<li class="corr-note">${escapeHtml(it.text.replace(/\*\*/g, ''))}</li>`;
    const fixed = correctionTokens(it.corrected);
    const original = it.original.split(/\s+/).filter(Boolean);
    const slips = correctionSlips(original, fixed.map((t) => t.text));
    const bold = fixed.map((t) => t.bold);
    const same = !slips.some(Boolean) && !bold.some(Boolean);
    n += 1;
    return `<li class="corr-card"><span class="corr-n">${n}</span><div class="corr-body">
      <div class="corr-label">You wrote</div>${correctionLine(original, slips, 'slip')}
      <div class="corr-label ok">${same ? 'Fine as it is' : 'Corrected'}</div>${correctionLine(fixed.map((t) => t.text), bold, 'fix')}
    </div></li>`;
  }).join('')}</ul>`;
}

/* The buttons over a box that takes formatting.
   Nothing clever: they wrap what is selected, or drop the markers in and put the
   cursor between them, which is what somebody expects if they press bold before
   typing rather than after. */
function formatBar(targetId) {
  return `<span class="fmt" data-fmt-for="${targetId}">
    <button type="button" class="fmt-b" data-wrap="**" title="Bold (Ctrl+B)"><b>B</b></button>
    <button type="button" class="fmt-i" data-wrap="*" title="Italic (Ctrl+I)"><i>I</i></button>
  </span>`;
}

function wrapSelection(box, marker) {
  const start = box.selectionStart;
  const end = box.selectionEnd;
  const chosen = box.value.slice(start, end);
  const before = box.value.slice(0, start);
  const after = box.value.slice(end);

  /* Pressing bold on something already bold takes it off again, which is what
     the button appears to promise. */
  if (chosen && before.endsWith(marker) && after.startsWith(marker)) {
    box.value = before.slice(0, -marker.length) + chosen + after.slice(marker.length);
    box.setSelectionRange(start - marker.length, end - marker.length);
  } else {
    box.value = `${before}${marker}${chosen}${marker}${after}`;
    box.setSelectionRange(start + marker.length, end + marker.length);
  }
  box.focus();
  box.dispatchEvent(new Event('input', { bubbles: true }));
}

function bindFormatBars(root = document) {
  root.querySelectorAll('[data-fmt-for]').forEach((bar) => {
    if (bar.dataset.bound) return;
    bar.dataset.bound = '1';
    const box = document.getElementById(bar.dataset.fmtFor);
    if (!box) return;
    bar.querySelectorAll('[data-wrap]').forEach((button) => {
      // Down rather than click, so the box does not lose its selection first.
      button.addEventListener('mousedown', (event) => {
        event.preventDefault();
        wrapSelection(box, button.dataset.wrap);
      });
    });
    if (box.dataset.fmtKeys) return;
    box.dataset.fmtKeys = '1';
    box.addEventListener('keydown', (event) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'b') { event.preventDefault(); wrapSelection(box, '**'); }
      if (key === 'i') { event.preventDefault(); wrapSelection(box, '*'); }
    });
  });
}

/* The like, and everything else.
   ------------------------------------------------------------------
   Liking something is the commonest thing anybody does here and it was two
   clicks: open a picker, choose from eight. So the thumb has a button of its
   own that toggles on the first press, and the picker keeps the rest.

   One reaction each is still the rule — the count under an emoji is a count of
   people, which is the only thing anybody reads it for — so liking something
   you had hearted moves your reaction rather than adding to it. */
const LIKE_EMOJI = '👍';

function reactionRow(type, id, reactions = [], size = '') {
  const rows = reactions || [];
  const like = rows.find((row) => row.emoji === LIKE_EMOJI);
  const others = rows.filter((row) => row.emoji !== LIKE_EMOJI);

  const chip = (row) => `
    <button class="rx ${row.mine ? 'on' : ''} ${size}" data-react="${type}" data-id="${id}" data-emoji="${row.emoji}"
      aria-pressed="${Boolean(row.mine)}" title="${row.count} ${row.count === 1 ? 'person' : 'people'}">
      <span>${row.emoji}</span><b>${row.count}</b>
    </button>`;

  return `<span class="rx-row" data-rx-for="${type}:${id}">
    <button class="rx like ${like?.mine ? 'on' : ''} ${size}" data-react="${type}" data-id="${id}" data-emoji="${LIKE_EMOJI}"
      aria-pressed="${Boolean(like?.mine)}" title="${like ? `${like.count} ${like.count === 1 ? 'person likes' : 'people like'} this` : 'Like this'}">
      <span>${LIKE_EMOJI}</span><b>${like?.count || ''}</b>
    </button>
    ${others.map(chip).join('')}
    <button class="rx add ${size}" data-react-open="${type}" data-id="${id}" aria-label="Add a different reaction">${svg.smile}</button>
  </span>`;
}

/* Redraws one reaction row in place. Re-rendering the feed would lose the
   reader's scroll position for the sake of a single count. */
function applyReactions(type, id, reactions) {
  document.querySelectorAll(`[data-rx-for="${type}:${id}"]`).forEach((row) => {
    row.outerHTML = reactionRow(type, id, reactions, row.classList.contains('sm') ? 'sm' : '');
  });
  bindReactions(document);
  if (modalRoot) bindReactions(modalRoot);
}

/* Somebody with a photograph gets their photograph. Somebody without gets
   initials on a colour derived from their name, so the same person is the same
   colour on every screen and every load. */
function boardAvatar(author, size = '') {
  const name = String(author?.name || '?');
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  const colour = AVATAR_COLOURS[hash % AVATAR_COLOURS.length];
  const fallback = `<span class="fa ${size} is-initials" style="background:${colour}">${escapeHtml(initials(name))}</span>`;
  if (!author?.id || !author?.avatar) return fallback;
  /* A picture that will not load — a file removed underneath us, or a preview
     with no server behind it — falls back to initials rather than leaving the
     broken-image glyph sitting in the middle of the feed. */
  return `<img class="fa ${size}" src="/api/media/avatar/${author.id}" alt="${escapeHtml(name)}" loading="lazy"
    onerror="this.outerHTML=this.dataset.fallback" data-fallback="${escapeHtml(fallback)}">`;
}

const me = () => ({ id: state.user?.id, name: state.user?.name, avatar: state.user?.hasAvatar });

/* "3h" reads faster than a date when the point of the line is how recent
   something is. Past a week the date comes back, because "63d" is not a unit
   anybody thinks in. */
function timeAgo(value) {
  if (!value) return '';
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  return fmtDate(value, { dateStyle: 'medium' });
}

/* When something is due to appear. Read by the teacher only. */
function scheduledFor(value) {
  const at = new Date(value).getTime();
  const minutes = Math.round((at - Date.now()) / 60000);
  if (minutes < 60) return `in ${Math.max(1, minutes)} min`;
  if (minutes < 60 * 24) return `in ${Math.round(minutes / 60)}h`;
  return fmtDate(value, { weekday: true, time: true, dateStyle: 'short' });
}

const boardApi = () => (state.user.role === 'admin' ? '/api/admin' : '/api/student');
const isAdmin = () => state.user.role === 'admin';

/* Mirrors src/videolinks.js. Anything not recognisably one of these two is
   refused rather than dropped into an iframe. */
const VIDEO_PATTERNS = [
  ['loom', /loom\.com\/(?:share|embed)\/([a-zA-Z0-9]{8,})/i],
  ['youtube', /youtube\.com\/watch\?(?:[^\s]*&)?v=([a-zA-Z0-9_-]{6,})/i],
  ['youtube', /youtu\.be\/([a-zA-Z0-9_-]{6,})/i],
  ['youtube', /youtube\.com\/shorts\/([a-zA-Z0-9_-]{6,})/i],
  ['youtube', /youtube\.com\/live\/([a-zA-Z0-9_-]{6,})/i],
];

function videoEmbed(url) {
  for (const [kind, pattern] of VIDEO_PATTERNS) {
    const match = String(url || '').match(pattern);
    if (!match) continue;
    return {
      kind,
      src: kind === 'loom'
        ? `https://www.loom.com/embed/${match[1]}`
        : `https://www.youtube-nocookie.com/embed/${match[1]}`,
    };
  }
  return null;
}

async function reloadBoard() {
  const params = new URLSearchParams();
  if (state.boardSort === 'hot') params.set('sort', 'hot');
  if (state.boardCategoryId) params.set('categoryId', state.boardCategoryId);
  const suffix = params.toString() ? `?${params}` : '';
  try {
    state.community = isAdmin()
      ? await api(`/api/admin/community/${state.communityClassId}${suffix}`)
      : await api(`/api/student/community${suffix}`);
  } catch (error) { return showToast(error.message, 'error'); }
  if (isAdmin()) {
    shell({ nav: adminNav(), content: communityView(), title: 'Community', roleLabel: 'Administrator' });
    bindAdminView();
  } else renderStudent();
}

/* ------------------------------------------------------------------
   Composing
   ------------------------------------------------------------------ */

/* Attachments being staged for the post currently being written. Held here
   rather than in the form because a GIF is chosen in a second dialog, and the
   half-written post underneath has to survive that. */
let draftAttachments = [];

/* What the composer had in it when it was interrupted. Choosing a GIF opens a
   second dialog over the first, and a dialog that throws away a half-written
   post is worse than no GIF picker at all. */
let composerDraft = null;

function captureComposer() {
  const form = document.getElementById('thread-form');
  if (!form) return;
  composerDraft = {
    title: form.title.value,
    body: form.body.value,
    categoryId: form.categoryId?.value || null,
    when: document.getElementById('composer-when')?.value || '',
    pinned: Boolean(form.pinned?.checked),
  };
}

const MAX_ATTACHMENT_MB = 40;

/** "2.4 MB", the way a file manager writes it. */
function fileSize(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function attachmentFormat(item) {
  if (item.kind === 'gif') return 'GIF';
  if (item.kind === 'bunny') return 'VIDEO';
  if (item.kind === 'loom') return 'LOOM';
  if (item.kind === 'youtube') return 'VIDEO';
  return /\.docx$/i.test(item.fileName || '') || String(item.mimeType || '').includes('wordprocessingml')
    ? 'DOCX' : 'PDF';
}

/* One row per attachment: the format as a badge, the name, the size, and either
   a progress bar while it is going up or a tick once it is there. Modelled on
   the Untitled UI file uploader, which is the same design language the rest of
   this interface already uses. */
function attachmentRow(item, index) {
  const format = attachmentFormat(item);
  const failed = Boolean(item.error);
  const uploading = !failed && item.progress != null && item.progress < 100;
  return `<div class="fu-row ${failed ? 'is-failed' : ''}" data-attachment="${index}">
    <span class="fu-badge fu-${format.toLowerCase()}">
      ${item.kind === 'gif' ? `<img src="${escapeHtml(item.preview || item.url)}" alt="">` : `<i>${format}</i>`}
    </span>
    <div class="fu-copy">
      <strong>${escapeHtml(item.fileName || (item.kind === 'gif' ? 'GIF' : format))}</strong>
      <span>${failed ? escapeHtml(item.error) : item.sizeBytes ? fileSize(item.sizeBytes) : format}</span>
      ${uploading ? `<div class="fu-bar"><span style="width:${item.progress}%"></span></div>` : ''}
    </div>
    ${uploading
      ? `<span class="fu-pct">${item.progress}%</span>`
      : failed
        ? ''
        : `<span class="fu-done">${svg.tick}</span>`}
    <button type="button" class="fu-x" data-drop-attachment="${index}" aria-label="Remove ${escapeHtml(item.fileName || 'attachment')}">${svg.trash}</button>
  </div>`;
}

function renderDraftAttachments() {
  const holder = document.getElementById('draft-attachments');
  if (!holder) return;
  holder.innerHTML = draftAttachments.map(attachmentRow).join('');
  holder.classList.toggle('hidden', !draftAttachments.length);
  holder.querySelectorAll('[data-drop-attachment]').forEach((button) => button.addEventListener('click', () => {
    draftAttachments.splice(Number(button.dataset.dropAttachment), 1);
    renderDraftAttachments();
  }));
}

/* XHR rather than fetch, because fetch cannot report upload progress and a
   40MB scan over a slow connection with no feedback looks like a hung page. */
function uploadDocument(file, onProgress) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('file', file);
    const request = new XMLHttpRequest();
    request.open('POST', '/api/admin/community/attachments');
    request.withCredentials = true;
    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    });
    request.addEventListener('load', () => {
      let payload = {};
      try { payload = JSON.parse(request.responseText); } catch { /* handled below */ }
      if (request.status >= 200 && request.status < 300) resolve(payload);
      else reject(new Error(payload.error || 'That file could not be uploaded.'));
    });
    request.addEventListener('error', () => reject(new Error('That file could not be uploaded.')));
    request.send(form);
  });
}

/* A video for a post goes to Bunny straight from here.
   ------------------------------------------------------------------
   The portal reserves the video and signs this one upload; the file itself never
   passes through the portal's server, which is what lets a phone video of a few
   hundred megabytes go up with a progress bar instead of timing out. TUS is the
   resumable protocol Bunny takes: one request to open the upload, then the file
   in pieces. A piece that fails is retried from wherever Bunny says it got to. */
const TUS_PIECE = 16 * 1024 * 1024;

function tusSend(location, auth, offset, piece, onSent) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PATCH', location);
    for (const [name, value] of Object.entries(auth)) request.setRequestHeader(name, value);
    request.setRequestHeader('Upload-Offset', String(offset));
    request.setRequestHeader('Content-Type', 'application/offset+octet-stream');
    request.upload.addEventListener('progress', (event) => onSent(event.loaded));
    request.addEventListener('load', () => {
      if (request.status >= 200 && request.status < 300) {
        return resolve(Number(request.getResponseHeader('Upload-Offset')) || offset + piece.size);
      }
      reject(new Error(`The video upload stopped (${request.status}).`));
    });
    request.addEventListener('error', () => reject(new Error('The connection dropped during the video upload.')));
    request.send(piece);
  });
}

async function tusUpload(file, ticket, onProgress) {
  const auth = {
    AuthorizationSignature: ticket.signature,
    AuthorizationExpire: String(ticket.expires),
    VideoId: ticket.videoId,
    LibraryId: String(ticket.libraryId),
    'Tus-Resumable': '1.0.0',
  };
  const b64 = (value) => btoa(unescape(encodeURIComponent(value)));
  const opened = await fetch(ticket.endpoint, {
    method: 'POST',
    headers: { ...auth, 'Upload-Length': String(file.size), 'Upload-Metadata': `filetype ${b64(file.type || 'video/mp4')},title ${b64(file.name)}` },
  });
  if (!opened.ok || !opened.headers.get('Location')) throw new Error(`Bunny would not take the video (${opened.status}).`);
  const location = new URL(opened.headers.get('Location'), ticket.endpoint).href;
  let offset = 0;
  while (offset < file.size) {
    const piece = file.slice(offset, offset + TUS_PIECE);
    const from = offset;
    for (let attempt = 0; ; attempt += 1) {
      try {
        offset = await tusSend(location, auth, from, piece, (sent) =>
          onProgress(Math.min(99, Math.floor(((from + sent) / file.size) * 100))));
        break;
      } catch (error) {
        if (attempt >= 4) throw error;
        await new Promise((resolve) => setTimeout(resolve, 2000 * (attempt + 1)));
        // Where Bunny got to, so a piece that half arrived is not sent twice.
        const head = await fetch(location, { method: 'HEAD', headers: auth }).catch(() => null);
        const at = Number(head?.headers.get('Upload-Offset'));
        if (head?.ok && Number.isFinite(at) && at !== from) { offset = at; break; }
      }
    }
  }
  onProgress(100);
}

async function acceptVideos(files) {
  for (const file of [...files]) {
    if (!String(file.type || '').startsWith('video/') && !/\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(file.name)) {
      draftAttachments.push({ kind: 'bunny', fileName: file.name, sizeBytes: file.size, error: 'That is not a video file.' });
      renderDraftAttachments();
      continue;
    }
    const row = { kind: 'bunny', fileName: file.name, sizeBytes: file.size, mimeType: file.type || 'video/mp4', progress: 0 };
    draftAttachments.push(row);
    renderDraftAttachments();
    try {
      const ticket = await api('/api/admin/community/videos', { method: 'POST', body: { fileName: file.name, sizeBytes: file.size } });
      await tusUpload(file, ticket, (percent) => { row.progress = percent; renderDraftAttachments(); });
      Object.assign(row, { url: `bunny:${ticket.videoId}`, storedName: ticket.videoId, progress: 100 });
    } catch (error) {
      row.error = error.message;
      delete row.progress;
    }
    renderDraftAttachments();
  }
}

/* Checked here as well as on the server so somebody does not watch a 60MB file
   upload for a minute only to be told at the end. */
async function acceptDocuments(files) {
  for (const file of [...files]) {
    if (file.size > MAX_ATTACHMENT_MB * 1024 * 1024) {
      draftAttachments.push({ kind: 'file', fileName: file.name, sizeBytes: file.size,
        error: `Too large — the limit is ${MAX_ATTACHMENT_MB}MB.` });
      renderDraftAttachments();
      continue;
    }
    const row = { kind: 'file', fileName: file.name, sizeBytes: file.size, progress: 0 };
    draftAttachments.push(row);
    renderDraftAttachments();
    try {
      const uploaded = await uploadDocument(file, (percent) => {
        row.progress = percent;
        renderDraftAttachments();
      });
      Object.assign(row, uploaded, { progress: 100 });
    } catch (error) {
      row.error = error.message;
      delete row.progress;
    }
    renderDraftAttachments();
  }
}


/* Emoji, for anybody writing anything.
   ------------------------------------------------------------------
   The board already had reactions, but those are a fixed set of eight and they
   sit on a post rather than in it. This is for writing: a student answering a
   comment wants a 😅 in the sentence, not stuck to the end of somebody else's.

   No library and no image set — these are characters, and every device the
   portal runs on already draws them. Grouped the way people look for them
   rather than by Unicode block, and searchable by the words somebody would
   actually type. */
const EMOJI_GROUPS = [
  {
    name: 'Smileys',
    items: [
      ['😀', 'grin happy smile'], ['😄', 'happy smile laugh'], ['😅', 'sweat relief phew nervous'],
      ['😂', 'laugh crying funny'], ['🙂', 'smile slight'], ['😉', 'wink'],
      ['😊', 'blush happy warm'], ['🥰', 'love hearts adore'], ['😍', 'love heart eyes'],
      ['🤔', 'thinking wonder hmm'], ['😬', 'grimace awkward yikes'], ['😴', 'sleep tired'],
      ['😭', 'crying sob'], ['😱', 'shock scream'], ['🥳', 'party celebrate'],
      ['😇', 'angel innocent'], ['🙃', 'upside down'], ['😌', 'relieved calm'],
    ],
  },
  {
    name: 'Gestures',
    items: [
      ['👍', 'thumbs up yes good'], ['👏', 'clap well done applause'], ['🙏', 'thanks please pray'],
      ['💪', 'strong muscle effort'], ['🤝', 'handshake agree'], ['👋', 'wave hello hi'],
      ['✌️', 'peace victory'], ['🤞', 'fingers crossed luck'], ['👌', 'ok perfect'],
      ['🫶', 'heart hands love'],
    ],
  },
  {
    name: 'Hearts and marks',
    items: [
      ['❤️', 'heart love red'], ['💚', 'green heart'], ['✨', 'sparkles nice'],
      ['🎉', 'party celebrate congratulations'], ['⭐', 'star'], ['🔥', 'fire great'],
      ['✅', 'tick done correct'], ['❌', 'cross wrong no'], ['❓', 'question'],
      ['❗', 'exclamation important'],
    ],
  },
  {
    name: 'Course',
    items: [
      ['📚', 'books study reading'], ['✏️', 'pencil write homework'], ['📝', 'note writing exam'],
      ['🎧', 'headphones listening audio'], ['🗣️', 'speaking oral talk'], ['📖', 'book reading'],
      ['🍀', 'clover luck irish'], ['☘️', 'shamrock irish ireland'], ['🇮🇪', 'ireland flag irish'],
      ['⏰', 'clock time deadline'], ['📅', 'calendar date'], ['🎓', 'graduate exam course'],
    ],
  },
];

/* The most recently used, kept on this device. A picker that always opens on the
   same grid makes somebody hunt for the four they actually use. */
function recentEmoji() {
  try { return JSON.parse(localStorage.getItem('gg-recent-emoji') || '[]').slice(0, 12); }
  catch { return []; }
}

function rememberEmoji(emoji) {
  try {
    const next = [emoji, ...recentEmoji().filter((item) => item !== emoji)].slice(0, 12);
    localStorage.setItem('gg-recent-emoji', JSON.stringify(next));
  } catch { /* private browsing; the picker still works, it just forgets. */ }
}

/**
 * Attach a picker to a text box.
 *
 * The emoji goes in at the cursor rather than at the end, because somebody
 * adding one to a sentence they have already written is the normal case.
 */
function emojiButton(targetId) {
  return `<button type="button" class="emoji-btn" data-emoji-for="${targetId}"
    aria-label="Add an emoji" title="Add an emoji">${svg.smiley}</button>`;
}

function bindEmojiButtons(root = document) {
  root.querySelectorAll('[data-emoji-for]').forEach((button) => {
    if (button.dataset.bound) return;
    button.dataset.bound = '1';
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      openEmojiPicker(button, button.dataset.emojiFor);
    });
  });
}

function openEmojiPicker(anchorElement, targetId) {
  document.querySelectorAll('.emoji-pop').forEach((open) => open.remove());
  const recent = recentEmoji();

  const grid = (items) => `<div class="emoji-grid">${items.map(([emoji, words]) =>
    `<button type="button" class="emoji-pick" data-emoji="${emoji}" data-words="${escapeHtml(words || '')}"
      title="${escapeHtml((words || '').split(' ')[0])}">${emoji}</button>`).join('')}</div>`;

  const pop = document.createElement('div');
  pop.className = 'emoji-pop';
  pop.innerHTML = `
    <div class="emoji-search"><input type="search" placeholder="Search" aria-label="Search emoji"></div>
    <div class="emoji-scroll">
      ${recent.length ? `<h5>Recent</h5>${grid(recent.map((emoji) => [emoji, '']))}` : ''}
      ${EMOJI_GROUPS.map((group) => `<h5>${escapeHtml(group.name)}</h5>${grid(group.items)}`).join('')}
    </div>
    <p class="emoji-none hidden">Nothing matching that.</p>`;
  document.body.append(pop);

  // Against the button, nudged back on screen if it would hang off an edge.
  const box = anchorElement.getBoundingClientRect();
  const width = pop.offsetWidth;
  const height = pop.offsetHeight;
  pop.style.left = `${Math.max(12, Math.min(box.left, window.innerWidth - width - 12))}px`;
  pop.style.top = box.top - height - 8 > 8 ? `${box.top - height - 8}px` : `${box.bottom + 8}px`;

  const search = pop.querySelector('input');
  const none = pop.querySelector('.emoji-none');
  search.addEventListener('input', () => {
    const term = search.value.trim().toLowerCase();
    let showing = 0;
    pop.querySelectorAll('.emoji-pick').forEach((pick) => {
      const hit = !term || (pick.dataset.words || '').includes(term);
      pick.classList.toggle('hidden', !hit);
      if (hit) showing += 1;
    });
    // A heading with nothing under it reads as a bug.
    pop.querySelectorAll('.emoji-grid').forEach((section) => {
      const empty = !section.querySelector('.emoji-pick:not(.hidden)');
      section.classList.toggle('hidden', empty);
      section.previousElementSibling?.classList.toggle('hidden', empty);
    });
    none.classList.toggle('hidden', showing > 0);
  });

  pop.querySelectorAll('.emoji-pick').forEach((pick) => pick.addEventListener('click', () => {
    insertEmoji(targetId, pick.dataset.emoji);
    rememberEmoji(pick.dataset.emoji);
    pop.remove();
  }));

  const close = (event) => {
    if (pop.contains(event.target) || anchorElement.contains(event.target)) return;
    pop.remove();
    document.removeEventListener('click', close);
  };
  setTimeout(() => document.addEventListener('click', close), 0);
  document.addEventListener('keydown', function escape(event) {
    if (event.key !== 'Escape') return;
    pop.remove();
    document.removeEventListener('keydown', escape);
  });
  search.focus();
}

/* At the cursor, not at the end — somebody adding one to a sentence they have
   already written is the normal case, and the cursor is left after it so they
   can keep typing. */
function insertEmoji(targetId, emoji) {
  const field = document.getElementById(targetId);
  if (!field) return;
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? field.value.length;
  field.value = field.value.slice(0, start) + emoji + field.value.slice(end);
  const at = start + emoji.length;
  field.setSelectionRange(at, at);
  field.focus();
  // Anything watching the field — the video preview, a draft capture — should
  // see this the same way it sees typing.
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

/* Where the post is going.
   ------------------------------------------------------------------
   This was a menu, and before that a native select. Both hid the choice behind
   a click, and something hidden behind a click gets whatever it was already
   showing — which is how everything ends up in General.

   The categories are laid out as the same chips the board itself filters by, so
   picking one is a decision somebody makes rather than a default they accept,
   and the thing they are choosing looks like the thing they will see it under
   afterwards.

   Nothing is preselected, and posting without one is refused. That is the point:
   a required choice with a default is not a choice. */
function categoryPicker(categories, selectedId) {
  return `<div class="cw-cats" id="cat-picker">
    <input type="hidden" name="categoryId" id="cat-value" value="${escapeHtml(selectedId || '')}">
    <span class="cw-cats-label">Post in</span>
    <span class="cw-cats-row" role="radiogroup" aria-label="Choose a category">
      ${categories.map((row) => `<button type="button" class="cat ${row.id === selectedId ? 'on' : ''}"
        role="radio" aria-checked="${row.id === selectedId}" data-cat="${row.id}">${escapeHtml(row.name)}</button>`).join('')}
    </span>
  </div>`;
}

function bindCategoryPicker() {
  const picker = document.getElementById('cat-picker');
  if (!picker) return;
  picker.querySelectorAll('[data-cat]').forEach((chip) => chip.addEventListener('click', () => {
    document.getElementById('cat-value').value = chip.dataset.cat;
    picker.querySelectorAll('[data-cat]').forEach((other) => {
      other.classList.toggle('on', other === chip);
      other.setAttribute('aria-checked', String(other === chip));
    });
    // Clears the "pick one" state the moment one is picked.
    picker.classList.remove('is-missing');
  }));
}

/** Nothing chosen is a reason not to post, and the reason is shown where the choice is. */
function categoryChosen() {
  const picker = document.getElementById('cat-picker');
  // A board with no categories at all cannot require one.
  if (!picker || !picker.querySelector('[data-cat]')) return true;
  if (document.getElementById('cat-value')?.value) return true;
  picker.classList.add('is-missing');
  picker.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  return false;
}


/* Emailing the class about a post.
   ------------------------------------------------------------------
   Off unless asked for, and it says how many people it will reach before it is
   ticked rather than after it is sent. Mailing thirty people is not undoable,
   and the number is the thing that makes somebody read the post once more first.

   The count comes from the server, worked out by the same rule that decides who
   actually gets one — a figure calculated separately for the screen would be
   free to drift from what happens. */
function emailClassToggle(draft) {
  const count = state.community?.emailAudience ?? 0;
  if (!count) {
    return '<span class="cw-email none">Nobody on this class to email yet</span>';
  }
  return `<label class="cw-pin cw-email"><input type="checkbox" name="notifyEmail" ${draft?.notifyEmail ? 'checked' : ''}>
    Email the class (${count} student${count === 1 ? '' : 's'})</label>`;
}

/* The post being edited, when the composer was opened from a post's Edit
   button rather than New post. Kept outside the dialog for the same reason as
   the draft: a second dialog can open over this one and come back. */
let composerEditingId = null;

function openComposer({ restore = false, editing = null } = {}) {
  const categories = state.community?.categories || [];
  const admin = isAdmin();
  if (!restore) {
    composerEditingId = editing?.id || null;
    // On an edit, what the post already holds sits in the list to keep or take off.
    draftAttachments = (editing?.attachments || []).map((item) => ({ ...item, existing: true }));
    composerDraft = editing
      ? { title: editing.title, body: editing.body, categoryId: editing.category_id || null, when: '', pinned: false }
      : null;
  }
  const draft = composerDraft;
  const editingNow = Boolean(composerEditingId);
  const tool = (id, icon, label) => `<button type="button" class="tool" id="${id}" title="${label}" aria-label="${label}">${icon}</button>`;
  modal({
    title: '',
    wide: true,
    bare: true,
    body: `<form id="thread-form" class="composer-form">
      <header class="cw-head">
        ${boardAvatar(me(), 'sm')}
        <div class="cw-who">
          <strong>${escapeHtml(state.user.name)}</strong>
        </div>
        <button type="button" class="cw-x" data-close-modal aria-label="Close">${svg.x}</button>
      </header>

      ${/* Nothing preselected. The board's current filter is where somebody was
           reading, not where they mean to post, and carrying it over would make
           this a default wearing the clothes of a choice. Only a restored draft
           brings a category back with it. */
        categories.length ? categoryPicker(categories, draft?.categoryId || '') : ''}

      <input name="title" id="composer-title" placeholder="Title" autocomplete="off" required value="${escapeHtml(draft?.title || '')}">
      <textarea id="composer-body" name="body" rows="6" placeholder="Write something… paste a YouTube or Loom link and it will play here" required>${escapeHtml(draft?.body || '')}</textarea>
      <div id="video-preview" class="hidden"></div>
      ${admin ? `<label class="fu-zone hidden" id="fu-zone">
        <input type="file" id="pdf-input" multiple class="fu-input"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document">
        <span class="fu-icon">${svg.cloudUp}</span>
        <span class="fu-lead"><b>Click to upload</b> or drag and drop</span>
        <span class="fu-hint">PDF or Word document, up to ${MAX_ATTACHMENT_MB}MB</span>
      </label>` : ''}
      <div id="draft-attachments" class="fu-list hidden"></div>

      ${admin ? `<input type="file" id="video-input" multiple class="hidden"
        accept="video/*,.mp4,.mov,.m4v,.webm">` : ''}

      ${admin && !editingNow ? `<div class="schedule-row hidden" id="schedule-row">
        <label for="composer-when">Appears to students at</label>
        <input type="datetime-local" id="composer-when" value="${escapeHtml(draft?.when || '')}">
        <button type="button" class="cw-x small" id="schedule-clear" aria-label="Do not schedule">${svg.x}</button>
        <p class="muted small">Times in ${escapeHtml(classTimezone())}. Until then it sits in your feed marked Scheduled, and nobody is notified.</p>
      </div>` : ''}

      <footer class="cw-foot">
        <div class="composer-tools">
          <button type="button" class="tool" data-emoji-for="composer-body" aria-label="Add an emoji">${svg.smiley}</button>
          ${admin ? tool('attach-file', svg.paperclip || svg.cloudUp, 'Attach a file') : ''}
          ${admin ? tool('attach-video', svg.video, 'Upload a video') : ''}
          ${formatBar('composer-body')}
          ${admin ? tool('attach-dictate', svg.mic, 'Dictate') : ''}
        </div>
        <div class="cw-actions">
          ${admin && !editingNow ? `<label class="cw-pin"><input type="checkbox" name="pinned" ${draft?.pinned ? 'checked' : ''}> Pin to the top</label>` : ''}
          ${admin && !editingNow ? emailClassToggle(draft) : ''}
          <button type="button" class="btn" data-close-modal>Cancel</button>
          ${admin && !editingNow ? '<button type="button" class="btn" id="schedule-toggle">Schedule</button>' : ''}
          <button type="button" class="btn primary" id="save-thread">${editingNow ? 'Save changes' : 'Post'}</button>
        </div>
      </footer>
      <div id="dictate-slot" class="hidden">${dictateButton('composer-body')}</div>
    </form>`,
    onOpen() {
      bindDictation();
      bindEmojiButtons(modalRoot);
      bindFormatBars(modalRoot);
      bindCategoryPicker();
      renderDraftAttachments();
      if (!draft) document.getElementById('composer-title')?.focus();

      /* The upload zone and the schedule row are folded away until asked for.
         An empty drop target and an empty date field took up half the dialog
         before there was anything in either of them. */
      const zone = document.getElementById('fu-zone');
      const scheduleRow = document.getElementById('schedule-row');
      const reveal = (element, toolId) => {
        element?.classList.remove('hidden');
        document.getElementById(toolId)?.classList.add('is-on');
      };
      /* Scheduling is a button of its own beside Post, not an icon among the
         formatting tools (Eamon, 2 Nov 2026: "I need a schedule post"). Pressing it
         opens the time, starting at nine tomorrow morning in the class's time zone,
         and Post becomes Schedule post; Post now puts it back. */
      const whenInput = document.getElementById('composer-when');
      const scheduleToggle = document.getElementById('schedule-toggle');
      const saveButton = document.getElementById('save-thread');
      const setScheduling = (on) => {
        scheduleRow?.classList.toggle('hidden', !on);
        if (!on && whenInput) whenInput.value = '';
        if (scheduleToggle) scheduleToggle.textContent = on ? 'Post now' : 'Schedule';
        if (saveButton && !composerEditingId) saveButton.textContent = on ? 'Schedule post' : 'Post';
      };
      if (draft?.when) setScheduling(true);
      scheduleToggle?.addEventListener('click', () => {
        if (!scheduleRow?.classList.contains('hidden')) return setScheduling(false);
        if (whenInput && !whenInput.value) {
          const today = toZonedInput(new Date()).slice(0, 10);
          whenInput.value = `${new Date(Date.parse(`${today}T00:00:00Z`) + 86400000).toISOString().slice(0, 10)}T09:00`;
        }
        setScheduling(true);
        whenInput?.focus();
      });
      document.getElementById('attach-file')?.addEventListener('click', () => {
        if (zone?.classList.contains('hidden')) { reveal(zone, 'attach-file'); document.getElementById('pdf-input')?.click(); }
        else { zone?.classList.add('hidden'); document.getElementById('attach-file')?.classList.remove('is-on'); }
      });
      document.getElementById('schedule-clear')?.addEventListener('click', () => setScheduling(false));

      document.getElementById('attach-video')?.addEventListener('click', () => document.getElementById('video-input')?.click());
      document.getElementById('video-input')?.addEventListener('change', async (event) => {
        const chosen = [...event.target.files];
        event.target.value = '';
        if (chosen.length) await acceptVideos(chosen);
      });

      const fileInput = document.getElementById('pdf-input');
      fileInput?.addEventListener('change', async (event) => {
        if (event.target.files.length) await acceptDocuments(event.target.files);
        event.target.value = '';
      });

      /* Drag and drop over the whole zone. The counter is because dragging over
         a child fires leave on the parent, which otherwise makes the highlight
         flicker as the pointer crosses the icon. */
      let depth = 0;
      zone?.addEventListener('dragenter', (event) => { event.preventDefault(); depth += 1; zone.classList.add('is-over'); });
      zone?.addEventListener('dragover', (event) => event.preventDefault());
      zone?.addEventListener('dragleave', () => { depth -= 1; if (depth <= 0) { depth = 0; zone.classList.remove('is-over'); } });
      zone?.addEventListener('drop', async (event) => {
        event.preventDefault();
        depth = 0;
        zone.classList.remove('is-over');
        if (event.dataTransfer?.files?.length) await acceptDocuments(event.dataTransfer.files);
      });
      // The dictate control itself lives in a hidden slot so the toolbar keeps
      // one consistent row of icons; this button drives it.
      document.getElementById('attach-dictate')?.addEventListener('click', () =>
        document.querySelector('#dictate-slot .dictate-btn')?.click());

      /* Dragging a file onto the dialog rather than onto the folded-away zone is
         the obvious thing to try, so it opens the zone and takes the file. */
      const form = document.getElementById('thread-form');
      form.addEventListener('dragover', (event) => event.preventDefault());
      form.addEventListener('drop', async (event) => {
        if (!admin || !event.dataTransfer?.files?.length) return;
        event.preventDefault();
        const dropped = [...event.dataTransfer.files];
        const videos = dropped.filter((file) => String(file.type || '').startsWith('video/'));
        const documents = dropped.filter((file) => !videos.includes(file));
        if (documents.length) { reveal(zone, 'attach-file'); await acceptDocuments(documents); }
        if (videos.length) await acceptVideos(videos);
      });
      const bodyField = document.getElementById('composer-body');
      bodyField.addEventListener('input', debounce(showVideoPreview, 250));
      bodyField.addEventListener('paste', () => setTimeout(showVideoPreview, 30));
      showVideoPreview();
      document.getElementById('save-thread').addEventListener('click', submitComposer);
    },
  });
}

/* What the pasted link will turn into, shown while it is still being written.
   The server does the real extraction on submit; this only has to agree with it
   about what counts as a video. */
function showVideoPreview() {
  const holder = document.getElementById('video-preview');
  if (!holder) return;
  const text = document.getElementById('composer-body')?.value || '';
  const found = [];
  for (const word of text.split(/\s+/)) {
    const video = videoEmbed(word);
    if (video && !found.some((item) => item.src === video.src)) found.push(video);
    if (found.length >= 3) break;
  }
  holder.innerHTML = found.map((video) => `<div class="att-video"><iframe src="${escapeHtml(video.src)}"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
    referrerpolicy="strict-origin-when-cross-origin"
    allowfullscreen title="${video.kind === 'loom' ? 'Loom video' : 'YouTube video'}"></iframe></div>`).join('');
  holder.classList.toggle('hidden', !found.length);
}

async function submitComposer() {
  const form = document.getElementById('thread-form');
  const data = new FormData(form);
  // A video still going up has no address yet, and posting now would drop it.
  if (draftAttachments.some((item) => item.progress != null && item.progress < 100 && !item.error)) {
    return showToast('Wait for the upload to finish, then post.', 'error');
  }
  const body = {
    title: String(data.get('title') || '').trim(),
    body: String(data.get('body') || '').trim(),
    categoryId: data.get('categoryId') || null,
    attachments: draftAttachments
      // A row that failed or is still going up has no address to save. One the
      // post already had is kept by its id.
      .filter((item) => (item.existing ? item.id : item.url) && !item.error)
      .map(({ id, existing, kind, url, storedName, fileName, mimeType, sizeBytes }) =>
        (existing ? { id }
          : kind === 'file' || kind === 'bunny' ? { kind, url, storedName, fileName, mimeType, sizeBytes } : { kind, url })),
  };
  if (!body.title || !body.body) return showToast('Give your post a line and a message.', 'error');
  /* Checked after the writing, so somebody who has typed a post is not stopped
     before they have said anything — and the picker marks itself rather than
     leaving a toast to explain a control further up the screen. */
  if (!categoryChosen()) return showToast('Choose where this post belongs.', 'error');
  if (composerEditingId) {
    const id = composerEditingId;
    try {
      await api(`/api/admin/community/thread/${id}/content`, { method: 'PATCH', body });
      closeModal();
      draftAttachments = [];
      composerDraft = null;
      composerEditingId = null;
      await openThread(id);
      await reloadBoard();
      showToast('Post updated');
    } catch (error) { showToast(error.message, 'error'); }
    return;
  }
  if (isAdmin()) {
    body.pinned = form.pinned.checked;
    body.notifyEmail = Boolean(form.notifyEmail?.checked);
    const when = document.getElementById('composer-when')?.value;
    if (when) {
      const at = fromZonedInput(when);
      if (new Date(at).getTime() <= Date.now()) return showToast('Pick a time in the future, or post it now.', 'error');
      body.publishedAt = at;
    }
  }
  try {
    await api(isAdmin() ? `/api/admin/community/${state.communityClassId}/threads` : '/api/student/community/threads',
      { method: 'POST', body });
    closeModal();
    draftAttachments = [];
    composerDraft = null;
    await reloadBoard();
    /* Say whether it went out, and to how many. "Posted" alone leaves somebody
       who ticked the box wondering whether it did anything. */
    const reach = state.community?.emailAudience ?? 0;
    if (body.notifyEmail && body.publishedAt) showToast(`Scheduled — the class will be emailed when it appears`);
    else if (body.notifyEmail) showToast(`Posted and emailed to ${reach} student${reach === 1 ? '' : 's'}`);
    else showToast(body.publishedAt ? 'Scheduled' : 'Posted');
  } catch (error) { showToast(error.message, 'error'); }
}

/* ------------------------------------------------------------------
   Reading
   ------------------------------------------------------------------ */

/* In the feed an attachment is a hint that there is more inside: a GIF plays
   because a still GIF is pointless, a Loom shows as a strip rather than sixteen
   iframes on one screen, and a PDF is a line you can open. */
function attachmentsPreview(items = [], full = false) {
  if (!items.length) return '';
  return `<div class="att">${items.map((item) => {
    if (item.kind === 'gif') return `<img class="att-gif" src="${escapeHtml(item.url)}" alt="GIF" loading="lazy">`;
    /* A video uploaded to the post: Bunny's player, on an address the server
       signed for this reader. Until Bunny has finished preparing it the player
       says so itself. */
    if (item.kind === 'bunny') {
      if (!/^https:\/\/iframe\.mediadelivery\.net\//.test(item.url || '')) return '';
      return `<div class="att-video"><iframe src="${escapeHtml(item.url)}"
        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
        allowfullscreen loading="lazy" title="${escapeHtml(item.fileName || 'Video')}"></iframe></div>`;
    }
    if (item.kind === 'loom' || item.kind === 'youtube') {
      const video = videoEmbed(item.url);
      if (!video) return '';
      const label = video.kind === 'loom' ? 'Loom video' : 'YouTube video';
      /* Players are embedded everywhere, in the feed as well as inside a post.
         A strip saying "watch this elsewhere" is a worse version of the thing
         it is standing in for. */
      /* The attribute set YouTube's own embed code ships with. Without the
         referrer policy some browsers send no referrer at all and YouTube
         answers with a player configuration error rather than the video. */
      return `<div class="att-video"><iframe src="${escapeHtml(video.src)}"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen loading="lazy" title="${label}"></iframe></div>`;
    }
    const format = /\.docx$/i.test(item.fileName || '') || String(item.mimeType || '').includes('wordprocessingml')
      ? 'DOCX' : 'PDF';
    return `<a class="att-strip" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
      ${svg.note}<span>${escapeHtml(item.fileName || 'Document')}</span><em>${format}</em></a>`;
  }).join('')}</div>`;
}

function feedPost(thread, admin) {
  const comments = thread.comment_count || 0;
  const body = String(thread.body || '');
  const clipped = body.length > 300;
  return `<article class="post ${thread.deleted_at ? 'is-removed' : ''} ${thread.scheduled ? 'is-scheduled' : ''}" data-open-thread="${thread.id}">
    <header class="post-top">
      ${boardAvatar(thread.author)}
      <div class="post-who">
        <span class="post-name">${escapeHtml(thread.author?.name || 'Removed account')}${thread.author?.role === 'admin' ? '<i class="tag-teacher">Teacher</i>' : ''}</span>
        <span class="post-meta">
          ${thread.scheduled ? `<b class="tag-sched">Scheduled ${escapeHtml(scheduledFor(thread.published_at))}</b>` : escapeHtml(timeAgo(thread.published_at || thread.created_at))}
          ${thread.pinned ? ' · <b>Pinned</b>' : ''}
          ${thread.edited_at ? ' · edited' : ''}
          ${thread.locked && admin ? ' · Closed' : ''}
          ${thread.deleted_at && admin ? ' · <b class="tag-removed">Removed</b>' : ''}
        </span>
      </div>
      ${thread.category_name ? `<span class="post-cat">${escapeHtml(thread.category_name)}</span>` : ''}
    </header>
    <h3 class="post-title">${escapeHtml(thread.title)}</h3>
    <p class="post-body">${escapeHtml(body.slice(0, 300))}${clipped ? '…' : ''}</p>
    ${attachmentsPreview(thread.attachments)}
    <footer class="post-foot">
      ${reactionRow('thread', thread.id, thread.reactions)}
      <button class="act flat">${svg.comment}<span>${comments || ''}</span></button>
      ${thread.last_comment
        ? `<span class="post-last">
             ${boardAvatar({ id: thread.last_comment.id, name: thread.last_comment.name, avatar: thread.last_comment.avatar }, 'xs')}
             <span>Last comment ${escapeHtml(timeAgo(thread.last_comment.at))}</span>
           </span>`
        : ''}
    </footer>
  </article>`;
}

function feedComposerBar() {
  return `<button class="composer" id="open-composer">
    ${boardAvatar(me())}
    <span class="composer-hint">Write something to the class…</span>
    <span class="composer-icons">${svg.note}${svg.paperclip}${svg.video}</span>
  </button>`;
}

/* Pills, scrolling sideways when there are more than fit. Underlined tabs made
   the row look like page navigation; these read as filters, which is what they
   are. */
function feedFilters() {
  const categories = state.community?.categories || [];
  const active = state.boardCategoryId || '';
  const chip = (id, label) => `<button class="cat ${active === id ? 'on' : ''}" data-board-category="${id}">${escapeHtml(label)}</button>`;
  return `<div class="filters">
    <div class="cats">
      ${chip('', 'All')}
      ${categories.map((row) => chip(row.id, row.name)).join('')}
    </div>
    <div class="sorts">
      ${isAdmin() ? `<div class="seg board-state">
        <button class="seg-btn ${!state.boardState ? 'on' : ''}" data-board-state="">All</button>
        <button class="seg-btn ${state.boardState === 'open' ? 'on' : ''}" data-board-state="open">Open</button>
        <button class="seg-btn ${state.boardState === 'closed' ? 'on' : ''}" data-board-state="closed">Closed</button>
      </div>` : ''}
      <button class="sort ${state.boardSort !== 'hot' ? 'on' : ''}" data-board-sort="new">Latest</button>
      <button class="sort ${state.boardSort === 'hot' ? 'on' : ''}" data-board-sort="hot">Hot</button>
    </div>
  </div>`;
}

/* The column beside the feed.
   ------------------------------------------------------------------
   It carried a stat block with one number in it — how many posts the board had
   — which is a figure nobody has ever needed. What a person actually wants
   here is when they next have to be somewhere, so the next class moved in and
   the counter went out. The leaderboard stays: it is the one thing in the
   column that makes somebody post again. */
function feedSide() {
  const data = state.community;
  const klass = isAdmin() ? data?.class : state.studentData?.class;
  // The teacher gets it from the board payload, a student from their bootstrap.
  const next = isAdmin() ? data?.nextClass : state.studentData?.nextClass;
  const contributors = data?.contributors || [];

  return `<aside class="side">
    <section class="side-card side-class">
      <div class="side-top">
        <div class="side-mark">${escapeHtml(initials(klass?.programme_name || 'GG'))}</div>
        <div>
          <strong>${escapeHtml(klass?.programme_name || 'Your class')}</strong>
          <span>${escapeHtml(klass ? `${DAY_NAMES[klass.day_of_week]}s at ${String(klass.start_time).slice(0, 5)}` : '')}</span>
        </div>
      </div>
      ${next ? sideNextClass(next) : ''}
    </section>

    <section class="side-card">
      <h4>Most active this month</h4>
      ${contributors.length
        ? `<ol class="rank">${contributors.map((row, index) => `<li class="${index < 3 ? 'is-top' : ''}">
            <span class="rank-n">${index + 1}</span>
            ${boardAvatar({ id: row.id, name: row.name, avatar: row.avatar }, 'sm')}
            <span class="rank-name">${escapeHtml(row.name)}</span>
            <span class="rank-v">${row.total}</span>
          </li>`).join('')}</ol>`
        : '<p class="side-empty">Nobody has posted yet this month. Be the first.</p>'}
    </section>
  </aside>`;
}

/* The next class, in the column rather than only on the deadlines screen —
   somebody reading the board on a Monday evening should not have to go looking
   for the link. Wording follows the banner: a countdown when it is close, the
   day otherwise. */
function sideNextClass(next) {
  /* In the class timezone, not the reader's. Formatted in a browser set to
     Singapore, a seven o'clock Monday class in Dublin reads as Tuesday — and
     the banner two inches above it would still say Monday. */
  const label = next.live
    ? 'Happening now'
    : next.soon
      ? `Starts in ${relativeWhen(next.minutesAway)}`
      : new Date(next.startsAt).toLocaleDateString('en-IE', {
          weekday: 'long', day: 'numeric', month: 'short',
          timeZone: next.timezone || 'Europe/Dublin',
        });
  return `<div class="side-next ${next.live ? 'is-live' : ''}">
    <div class="side-next-copy">
      <span>${next.isExtra ? 'Extra session' : 'Next class'}</span>
      <strong>${escapeHtml(label)}</strong>
      ${next.note ? `<em>${escapeHtml(/^pass\s*code/i.test(next.note) || !next.joinUrl ? `Passcode: ${passcodeOnly(next.note)}` : next.note)}</em>` : ''}
    </div>
    ${state.studentData?.liveReady && (next.live || next.soon || state.studentData?.liveNow)
      ? '<button class="btn primary small" data-go-live>Join</button>'
      : next.joinUrl && (next.live || next.soon)
        ? `<a class="btn primary small" href="${escapeHtml(next.joinUrl)}" target="_blank" rel="noopener">Join</a>`
        : ''}
  </div>`;
}

/** "40 minutes", "3 hours" — enough precision for a countdown, no more. */
function relativeWhen(minutes) {
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.round(minutes / 60);
  return `${hours} hour${hours === 1 ? '' : 's'}`;
}

function feedEmpty(admin) {
  return `<div class="feed-empty">
    <h3>${state.boardCategoryId ? 'Nothing here yet' : 'No posts yet'}</h3>
    <p>${admin
      ? 'Start it off with something worth replying to: a question about the last class, or where to find this week’s notes. An empty feed stays empty until somebody goes first, and it is usually easier for that somebody to be you.'
      : 'Be the first. A question you think is too simple is usually the one three other people were also wondering about.'}</p>
  </div>`;
}

function feedLayout(admin) {
  const all = state.community?.threads || [];
  /* Filtered here rather than on the server: the board is one class's posts and
     already all in hand, so a round trip to hide some of them would be slower
     and no more correct. Students never set this. */
  const threads = admin && state.boardState
    ? all.filter((thread) => (state.boardState === 'closed' ? thread.locked : !thread.locked))
    : all;
  return `<div class="feed">
    <div class="feed-col">
      ${feedComposerBar()}
      ${feedFilters()}
      ${threads.length
        ? `<div class="posts">${threads.map((thread) => feedPost(thread, admin)).join('')}</div>`
        : (admin && state.boardState
            ? `<div class="feed-empty"><h3>Nothing ${escapeHtml(state.boardState)}</h3>
                <p>No posts on this board are ${escapeHtml(state.boardState)} at the moment.</p></div>`
            : feedEmpty(admin))}
    </div>
    ${feedSide()}
  </div>`;
}

function communityView() {
  const classes = state.classes || [];
  return `<div class="feed-head">
      <div>
        <h1>Community</h1>
        <p>One feed per class. Pin, close, remove or schedule anything.</p>
      </div>
      <div class="feed-head-actions">
        <select class="select" id="community-class">${classes.map((row) => `<option value="${row.id}" ${row.id === state.communityClassId ? 'selected' : ''}>${escapeHtml(classLabel(row))}</option>`).join('')}</select>
        <button class="btn" id="manage-categories">Categories</button>
        <button class="btn" id="open-schedule-plan">${svg.calendar} Scheduled</button>
      </div>
    </div>
    ${feedLayout(true)}`;
}

function studentCommunityView() {
  return `${studentHeader()}${feedLayout(false)}`;
}

/* ------------------------------------------------------------------
   One post
   ------------------------------------------------------------------ */

async function openThread(threadId) {
  let thread;
  try { thread = await api(`${boardApi()}/community/thread/${threadId}`); }
  catch (error) { return showToast(error.message, 'error'); }
  state.communityThread = thread;
  renderThreadDrawer();
}

/* Editing a comment in place.
   ------------------------------------------------------------------
   A small box rather than a dialog, because it is a repair rather than a
   decision: the comment is replaced by a text area holding what it says, and
   saving puts it back. Escape leaves it as it was.

   The board marks an edited comment as edited. That matters most for the case
   this makes possible — a teacher correcting a comment somebody else wrote —
   where nothing else on the screen would say the words had changed. */
function openCommentEditor(id) {
  const article = document.querySelector(`[data-edit-comment="${id}"]`)?.closest('.cmt');
  const text = article?.querySelector('.cmt-text');
  if (!article || !text || article.querySelector('.cmt-editor')) return;

  const comment = (state.communityThread?.comments || []).find((row) => row.id === id);
  const original = comment?.body ?? text.innerText;

  const editor = document.createElement('div');
  editor.className = 'cmt-editor';
  editor.innerHTML = `
    <textarea class="input" rows="3"></textarea>
    <div class="cmt-editor-actions">
      <button class="btn small" data-cancel-edit>Cancel</button>
      <button class="btn small primary" data-save-edit>Save</button>
    </div>`;
  const box = editor.querySelector('textarea');
  box.value = original;
  text.hidden = true;
  text.after(editor);
  box.focus();
  box.setSelectionRange(box.value.length, box.value.length);

  const close = () => { editor.remove(); text.hidden = false; };
  const save = async () => {
    const body = box.value.trim();
    if (!body) return showToast('A comment cannot be empty.', 'error');
    if (body === original) return close();
    const button = editor.querySelector('[data-save-edit]');
    button.disabled = true;
    try {
      await api(`/api/admin/community/post/${id}`, { method: 'PATCH', body: { body } });
      await openThread(state.communityThread.id);
      showToast('Comment updated');
    } catch (error) {
      button.disabled = false;
      showToast(error.message, 'error');
    }
  };

  editor.querySelector('[data-cancel-edit]').addEventListener('click', close);
  editor.querySelector('[data-save-edit]').addEventListener('click', save);
  box.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    // The same shortcut that sends a comment, so editing one feels like writing one.
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); save(); }
  });
}

/* One comment, and the replies that hang off it.
   ------------------------------------------------------------------
   One level of indent and no more. A reply to a reply joins the same exchange
   rather than starting a narrower one, so a long back-and-forth stays readable
   instead of marching off the right of the screen — the same choice most boards
   people already use have made.

   The reply box opens under the comment it answers rather than at the bottom of
   the page, because by the time somebody has read forty comments the box at the
   bottom has no visible connection to the one they meant to answer. */
function feedComment(comment, admin, replies = [], canReply = true) {
  const removed = Boolean(comment.deleted_at);
  return `<article class="cmt ${removed ? 'is-removed' : ''}" data-comment="${comment.id}">
    ${boardAvatar(comment.author, 'sm')}
    <div class="cmt-body">
      <div class="cmt-head">
        <span class="post-name">${escapeHtml(comment.author?.name || 'Removed account')}${comment.author?.role === 'admin' ? '<i class="tag-teacher">Teacher</i>' : ''}</span>
        <span class="post-meta">${escapeHtml(timeAgo(comment.created_at))}${comment.edited_at ? ' · edited' : ''}</span>
        ${admin && !removed ? `<button class="cmt-remove" data-edit-comment="${comment.id}">Edit</button>` : ''}
        ${admin ? `<button class="cmt-remove" data-post-removal="${comment.id}" data-removed="${removed}">${removed ? 'Restore' : 'Remove'}</button>` : ''}
      </div>
      ${removed
        ? '<p class="cmt-gone">This comment was removed.</p>'
        : `${comment.body ? `<div class="cmt-text">${richText(comment.body)}</div>` : ''}
           ${comment.voice_note ? `<div class="cmt-voice">${voiceNotePlayer(comment.voice_note)}</div>` : ''}
           <div class="cmt-foot">
             ${reactionRow('post', comment.id, comment.reactions, 'sm')}
             ${canReply ? `<button class="cmt-reply" data-reply-to="${comment.id}">Reply</button>` : ''}
           </div>`}
      ${replies.length ? `<div class="cmt-replies">${replies.map((reply) => feedComment(reply, admin, [], canReply)).join('')}</div>` : ''}
      <div class="cmt-reply-slot" data-reply-slot="${comment.id}"></div>
    </div>
  </article>`;
}

/* The comments of a thread, arranged. Anything whose parent has gone — removed
   and cleared out from under it — is drawn at the top level rather than
   disappearing with it. */
function commentTree(comments = []) {
  const byParent = new Map();
  const ids = new Set(comments.map((row) => row.id));
  for (const comment of comments) {
    const parent = comment.parent_id && ids.has(comment.parent_id) ? comment.parent_id : null;
    if (!byParent.has(parent)) byParent.set(parent, []);
    byParent.get(parent).push(comment);
  }
  return (byParent.get(null) || []).map((comment) => ({
    comment,
    replies: byParent.get(comment.id) || [],
  }));
}

function renderThreadDrawer() {
  const thread = state.communityThread;
  if (!thread) return;
  const admin = isAdmin();
  const withdrawn = Boolean(state.studentData?.withdrawnAt);
  const canComment = admin || (!thread.locked && !withdrawn);
  const comments = thread.comments || [];
  const tree = commentTree(comments);
  /* A panel over the middle of the screen rather than a drawer down the side.
     A post and its conversation is the thing being read, so it takes the middle
     and the feed dims behind it; a drawer put the reading matter in a column
     narrower than the feed it came from. */
  modal({
    wide: true,
    bare: true,
    title: thread.title,
    body: `
      <button class="close cmt-close" aria-label="Close" data-close-modal>${svg.x}</button>
      ${admin ? `<div class="mod-bar">
        <button class="btn small" id="edit-post">Edit</button>
        <button class="btn small" data-thread-pin="${thread.id}" data-pinned="${thread.pinned}">${thread.pinned ? 'Unpin' : 'Pin'}</button>
        <button class="btn small" data-thread-lock="${thread.id}" data-locked="${thread.locked}">${thread.locked ? 'Reopen' : 'Close'}</button>
        <button class="btn small" id="reschedule">${thread.scheduled ? 'Reschedule' : 'Schedule'}</button>
        <button class="btn small ${thread.deleted_at ? '' : 'danger'}" data-thread-removal="${thread.id}" data-removed="${Boolean(thread.deleted_at)}">${thread.deleted_at ? 'Restore' : 'Remove'}</button>
      </div>` : ''}
      ${thread.scheduled ? `<div class="sched-note">Not visible to students yet. Appears ${escapeHtml(fmtDate(thread.published_at, { weekday: true, time: true, dateStyle: 'medium' }))}.</div>` : ''}
      <article class="opening">
        <div class="post-top">
          ${boardAvatar(thread.author)}
          <div class="post-who">
            <span class="post-name">${escapeHtml(thread.author?.name || 'Removed account')}${thread.author?.role === 'admin' ? '<i class="tag-teacher">Teacher</i>' : ''}</span>
            <span class="post-meta">${escapeHtml(timeAgo(thread.published_at || thread.created_at))}${thread.category_name ? ` · ${escapeHtml(thread.category_name)}` : ''}${thread.edited_at ? ' · edited' : ''}</span>
          </div>
        </div>
        <h3 class="opening-title">${escapeHtml(thread.title)}</h3>
        <div class="cmt-text">${richText(thread.body)}</div>
        ${attachmentsPreview(thread.attachments, true)}
        <div class="opening-foot">${reactionRow('thread', thread.id, thread.reactions)}</div>
      </article>
      <h4 class="cmt-count">${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}</h4>
      <div class="cmts">${tree.map(({ comment, replies }) => feedComment(comment, admin, replies, canComment)).join('') || '<p class="side-empty">No comments yet. Be the first.</p>'}</div>
      ${admin && draftingFor('board').on ? `<div class="rd" id="reply-draft"><p class="muted small">Drafting a reply…</p></div>` : ''}
      ${canComment ? `<div class="reply">
        ${boardAvatar(me(), 'sm')}
        <div class="reply-box">
          ${dictateButton('reply-body')}
          <textarea id="reply-body" rows="2" data-grow placeholder="Write a comment"></textarea>
          <div class="reply-actions">
            ${formatBar('reply-body')}
            ${emojiButton('reply-body')}
            <button class="btn primary" id="send-reply">Comment</button>
            ${admin ? replyRecorder() : ''}
          </div>
        </div>
      </div>` : `<p class="side-empty">${withdrawn ? 'You have withdrawn from this course, so posting is closed.' : 'This post has been closed to new comments.'}</p>`}`,
    onOpen() {
      bindDictation();
      bindReactions(modalRoot);
      bindEmojiButtons(modalRoot);
      bindFormatBars(modalRoot);
      bindAutoGrow(modalRoot);
      // No request when board drafting is known to be off: nothing would come back.
      if (admin && draftingFor('board').on) loadReplyDraft(thread.id);
      if (admin) bindReplyRecorder();
      document.getElementById('send-reply')?.addEventListener('click', async () => {
        const body = document.getElementById('reply-body').value.trim();
        // A voice note can carry the whole reply, so the box may be empty when
        // there is a recording to send with it.
        if (!body && !pendingReplyAudio) return showToast('Write a comment, or record one.', 'error');
        try {
          const comment = await api(`${boardApi()}/community/thread/${thread.id}/replies`, {
            method: 'POST', body: { body: body || '🎧' },
          });
          if (pendingReplyAudio) {
            const form = new FormData();
            form.append('audio', pendingReplyAudio.blob, audioFileName(pendingReplyAudio.blob));
            form.append('seconds', String(pendingReplyAudio.seconds));
            await api(`/api/admin/voice-note/comment/${comment.id}`, { method: 'POST', body: form });
            pendingReplyAudio = null;
          }
          await openThread(thread.id);
          await reloadBoard();
        } catch (error) { showToast(error.message, 'error'); }
      });
      document.querySelector('[data-thread-pin]')?.addEventListener('click', (event) =>
        updateThread(thread.id, { pinned: event.currentTarget.dataset.pinned !== 'true' }));
      document.querySelector('[data-thread-lock]')?.addEventListener('click', (event) =>
        updateThread(thread.id, { locked: event.currentTarget.dataset.locked !== 'true' }));
      document.getElementById('reschedule')?.addEventListener('click', () => openScheduleModal(thread));
      document.getElementById('edit-post')?.addEventListener('click', () => openComposer({ editing: thread }));
      document.querySelector('[data-thread-removal]')?.addEventListener('click', async (event) => {
        const removed = event.currentTarget.dataset.removed !== 'true';
        if (removed && !(await askConfirm({
          title: 'Remove this post?',
          message: 'Students stop seeing it immediately. The comments are kept and you can restore the whole post at any time.',
          confirmLabel: 'Remove', danger: true,
        }))) return;
        try {
          await api(`/api/admin/community/thread/${thread.id}/removal`, { method: 'POST', body: { removed } });
          await openThread(thread.id); await reloadBoard();
          showToast(removed ? 'Post removed' : 'Post restored');
        } catch (error) { showToast(error.message, 'error'); }
      });
      modalRoot.querySelectorAll('[data-post-removal]').forEach((button) => button.addEventListener('click', async () => {
        try {
          await api(`/api/admin/community/post/${button.dataset.postRemoval}/removal`, { method: 'POST', body: { removed: button.dataset.removed !== 'true' } });
          await openThread(thread.id); await reloadBoard();
        } catch (error) { showToast(error.message, 'error'); }
      }));
      modalRoot.querySelectorAll('[data-edit-comment]').forEach((button) => button.addEventListener('click',
        () => openCommentEditor(button.dataset.editComment)));
      modalRoot.querySelectorAll('[data-reply-to]').forEach((button) => button.addEventListener('click',
        () => openInlineReply(thread, button.dataset.replyTo)));
      // Keep the reader where they were rather than at the top of a long thread.
      if (state.communityScrollTo) {
        modalRoot.querySelector(`[data-comment="${state.communityScrollTo}"]`)
          ?.scrollIntoView({ block: 'center' });
        state.communityScrollTo = null;
      }
    },
  });
}

/* Answering one comment, under that comment.
   ------------------------------------------------------------------
   Opened where the answer belongs rather than at the foot of the page. After
   forty comments the box at the bottom has no visible connection to the one
   somebody meant to answer, and the reply arrives looking like it was addressed
   to the room. */
function openInlineReply(thread, parentId) {
  const slot = modalRoot.querySelector(`[data-reply-slot="${parentId}"]`);
  if (!slot) return;
  if (slot.querySelector('textarea')) return slot.querySelector('textarea').focus();

  // One open at a time, so it is never ambiguous which one is being answered.
  modalRoot.querySelectorAll('[data-reply-slot]').forEach((other) => { other.innerHTML = ''; });

  // The name alone: the Teacher tag sits inside the same span.
  const name = modalRoot.querySelector(`[data-comment="${parentId}"] .post-name`)?.childNodes?.[0]?.textContent?.trim() || 'this comment';
  slot.innerHTML = `
    <div class="cmt-reply-box">
      <textarea id="inline-reply-${parentId}" rows="2" data-grow placeholder="Reply to ${escapeHtml(name)}"></textarea>
      <div class="cmt-reply-actions">
        ${formatBar(`inline-reply-${parentId}`)}
        <span class="cmt-reply-spacer"></span>
        <button class="btn small" data-cancel-reply>Cancel</button>
        <button class="btn small primary" data-send-reply>Reply</button>
      </div>
    </div>`;
  const box = slot.querySelector('textarea');
  bindAutoGrow(slot);
  bindFormatBars(slot);
  box.focus();

  const close = () => { slot.innerHTML = ''; };
  const send = async () => {
    const body = box.value.trim();
    if (!body) return showToast('Write a reply before sending.', 'error');
    const button = slot.querySelector('[data-send-reply]');
    button.disabled = true;
    try {
      const created = await api(`${boardApi()}/community/thread/${thread.id}/replies`, {
        method: 'POST', body: { body, parentId },
      });
      state.communityScrollTo = created?.id || parentId;
      await openThread(thread.id);
      await reloadBoard();
    } catch (error) {
      button.disabled = false;
      showToast(error.message, 'error');
    }
  };
  slot.querySelector('[data-cancel-reply]').addEventListener('click', close);
  slot.querySelector('[data-send-reply]').addEventListener('click', send);
  box.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); send(); }
  });
}

/* A term of posts in one go.
   ------------------------------------------------------------------
   Writing next term's twelve posts one at a time through the composer is the
   job this replaces. The planning already happens in a spreadsheet, so the
   spreadsheet is what it takes.

   Two screens: what is already queued, and bringing in a file. The file is read
   and shown back before anything is written, because a bad date in row nine
   should not leave eight posts on the board. */
async function openSchedulePlan() {
  let plan;
  try { plan = await api(`/api/admin/community/${state.communityClassId}/scheduled`); }
  catch (error) { return showToast(error.message, 'error'); }

  modal({
    title: 'Scheduled posts',
    subtitle: `Not yet visible to students. Times in ${plan.timezone}.`,
    wide: true,
    body: `<div class="plan">
      ${plan.posts.length ? scheduleCalendar(plan) : `<div class="plan-empty">
        <strong>Nothing is queued</strong>
        <span>Posts you schedule, one at a time or from a spreadsheet, wait here until their date.</span>
      </div>`}
    </div>`,
    footer: `<button class="btn" data-close-modal>Close</button>
      <button class="btn" id="download-template">Download template</button>
      <button class="btn primary" id="open-schedule-import">Import a spreadsheet</button>`,
    onOpen() {
      document.getElementById('open-schedule-import').addEventListener('click', openScheduleImport);
      document.getElementById('download-template').addEventListener('click', downloadScheduleTemplate);
      bindPlanRows();
    },
  });
}

/* Month by month, because a term is planned in months. A day with something on
   it carries the post; the rest are there to give the dates somewhere to sit. */
function scheduleCalendar(plan) {
  /* Everything here is read in the class timezone, not the reader's. A teacher
     checking the plan from abroad wants to know that the post goes out at nine
     on a Tuesday morning in Dublin — rendering it in their own clock would put
     it in the wrong cell as well as at the wrong time, and the heading already
     promises Dublin. */
  const zone = plan.timezone || 'Europe/Dublin';
  const inZone = (iso) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(new Date(iso)).reduce((all, part) => ({ ...all, [part.type]: part.value }), {});
    return {
      year: Number(parts.year), month: Number(parts.month), day: Number(parts.day),
      time: `${parts.hour}:${parts.minute}`,
    };
  };

  const byDay = new Map();
  let earliest = null;
  let latest = null;
  for (const post of plan.posts) {
    const at = inZone(post.published_at);
    const key = `${at.year}-${at.month}-${at.day}`;
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push({ ...post, at });
    const stamp = at.year * 12 + at.month;
    if (earliest === null || stamp < earliest) earliest = stamp;
    if (latest === null || stamp > latest) latest = stamp;
  }

  const months = [];
  for (let stamp = earliest; stamp <= latest; stamp += 1) {
    months.push({ year: Math.floor((stamp - 1) / 12), month: ((stamp - 1) % 12) + 1 });
  }

  return months.map(({ year, month }) => {
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    // Monday-first, matching the rest of the application.
    const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;

    const cells = [
      ...Array.from({ length: lead }, () => '<div class="plan-cell is-blank"></div>'),
      ...Array.from({ length: days }, (_, index) => {
        const posts = byDay.get(`${year}-${month}-${index + 1}`) || [];
        return `<div class="plan-cell ${posts.length ? 'has-post' : ''}">
          <span class="plan-date">${index + 1}</span>
          ${posts.map((post) => `<button type="button" class="plan-chip" data-plan-post="${post.id}"
            title="${escapeHtml(post.title)}">
            <b>${escapeHtml(post.at.time)}</b>
            <span>${escapeHtml(post.title)}</span>
          </button>`).join('')}
        </div>`;
      }),
    ];

    return `<section class="plan-month">
      <h4>${escapeHtml(new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-IE', { month: 'long', year: 'numeric', timeZone: 'UTC' }))}</h4>
      <div class="plan-grid">
        ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => `<div class="plan-head">${day}</div>`).join('')}
        ${cells.join('')}
      </div>
    </section>`;
  }).join('');
}

function bindPlanRows() {
  document.querySelectorAll('[data-plan-post]').forEach((button) => button.addEventListener('click', async () => {
    closeModal();
    await openThread(button.dataset.planPost);
  }));
}

/* Fetched rather than linked to. A plain download link would leave the page,
   and a failure would land somebody on a bare error rather than telling them
   what went wrong where they are. */
async function downloadScheduleTemplate() {
  try {
    const response = await fetch(`/api/admin/community/${state.communityClassId}/schedule-template`, { credentials: 'same-origin' });
    if (!response.ok) throw new Error('The template could not be prepared.');
    const url = URL.createObjectURL(new Blob([await response.text()], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'scheduled-posts-template.csv';
    document.body.append(link);
    link.click();
    link.remove();
    // Freed on the next turn of the loop, once the browser has taken it.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  } catch (error) { showToast(error.message, 'error'); }
}

/* The file, read and shown back before anything is written. */
function openScheduleImport() {
  modal({
    title: 'Import scheduled posts',
    subtitle: 'One row per post. Nothing is written until you have seen what it read.',
    wide: true,
    body: `<label class="fu-zone" id="csv-zone">
        <input class="fu-input" type="file" id="csv-input" accept=".csv,text/csv">
        <span class="fu-icon">${svg.cloudUp}</span>
        <span class="fu-lead"><b>Click to upload</b> or drag a CSV here</span>
        <span class="fu-hint">Columns: Date, Title, Body, Category, Pinned</span>
      </label>
      <p class="muted small">Dates can be written 25/12/2026 09:00 or 2026-12-25T09:00. A category must already exist. Not sure of the shape? <button type="button" class="text-link" id="template-link">Download the template</button>.</p>
      <div id="csv-preview"></div>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="csv-import" disabled>Import</button>`,
    onOpen() {
      document.getElementById('template-link')?.addEventListener('click', downloadScheduleTemplate);
      const input = document.getElementById('csv-input');
      const zone = document.getElementById('csv-zone');
      const preview = document.getElementById('csv-preview');
      const importButton = document.getElementById('csv-import');
      let chosen = null;

      const read = async (file) => {
        if (!file) return;
        chosen = file;
        preview.innerHTML = '<p class="muted small">Reading…</p>';
        importButton.disabled = true;
        const form = new FormData();
        form.append('file', file);
        let result;
        try { result = await api(`/api/admin/community/${state.communityClassId}/schedule-preview`, { method: 'POST', body: form }); }
        catch (error) { preview.innerHTML = `<p class="csv-bad">${escapeHtml(error.message)}</p>`; return; }
        preview.innerHTML = schedulePreview(result);
        importButton.disabled = result.ready === 0;
        importButton.textContent = result.ready
          ? `Schedule ${result.ready} post${result.ready === 1 ? '' : 's'}`
          : 'Nothing to import';
      };

      input.addEventListener('change', () => read(input.files?.[0]));
      ['dragenter', 'dragover'].forEach((type) => zone.addEventListener(type, (event) => {
        event.preventDefault(); zone.classList.add('is-over');
      }));
      ['dragleave', 'drop'].forEach((type) => zone.addEventListener(type, () => zone.classList.remove('is-over')));
      zone.addEventListener('drop', (event) => { event.preventDefault(); read(event.dataTransfer?.files?.[0]); });

      importButton.addEventListener('click', async () => {
        if (!chosen) return;
        const form = new FormData();
        form.append('file', chosen);
        importButton.disabled = true;
        try {
          const result = await api(`/api/admin/community/${state.communityClassId}/schedule-import`, { method: 'POST', body: form });
          closeModal();
          await reloadBoard();
          showToast(`${result.created} post${result.created === 1 ? '' : 's'} scheduled${result.skipped.length ? `, ${result.skipped.length} skipped` : ''}`);
        } catch (error) { importButton.disabled = false; showToast(error.message, 'error'); }
      });
    },
  });
}

/* Every row, in file order, with its problems named. A row is either going in
   or it is not, and it says which — a count alone leaves somebody guessing
   which nine of their twelve posts made it. */
function schedulePreview(result) {
  return `<div class="csv-summary">
      <span class="csv-ok">${result.ready} ready</span>
      ${result.problems ? `<span class="csv-bad">${result.problems} with problems</span>` : ''}
      <span class="muted small">Times read as ${escapeHtml(result.timezone)}</span>
    </div>
    <div class="table-wrap"><table class="data-table compact">
      <thead><tr><th>Row</th><th>When</th><th>Title</th><th>Category</th><th></th></tr></thead>
      <tbody>${result.rows.map((row) => `<tr class="${row.problems.length ? 'is-bad' : ''}">
        <td>${row.line}</td>
        <td>${escapeHtml(row.localWhen || '—')}${row.past && !row.problems.length ? '<b class="csv-note">publishes at once</b>' : ''}</td>
        <td>${escapeHtml(row.title || '—')}${row.pinned ? ' <span class="pill">Pinned</span>' : ''}</td>
        <td>${escapeHtml(row.categoryName || '—')}</td>
        <td>${row.problems.length
          ? `<span class="csv-bad">${escapeHtml(row.problems.join('; '))}</span>`
          : '<span class="csv-ok">will be scheduled</span>'}</td>
      </tr>`).join('')}</tbody>
    </table></div>`;
}

function openScheduleModal(thread) {
  modal({
    title: thread.scheduled ? 'Reschedule' : 'Schedule this post',
    subtitle: `Times in ${classTimezone()}.`,
    body: `<div class="form-field"><label for="sched-when">Appears to students at</label>
        <input type="datetime-local" id="sched-when" value="${toZonedInput(thread.published_at)}"></div>
      <p class="muted small">Setting a time in the past publishes it immediately.</p>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="save-schedule">Save</button>`,
    onOpen() {
      document.getElementById('save-schedule').addEventListener('click', async () => {
        const value = document.getElementById('sched-when').value;
        if (!value) return showToast('Pick a time.', 'error');
        try {
          await api(`/api/admin/community/thread/${thread.id}/schedule`, { method: 'PATCH', body: { publishedAt: fromZonedInput(value) } });
          closeModal(); await openThread(thread.id); await reloadBoard(); showToast('Schedule saved');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

/* Reactions update the one row that was touched. A feed that jumps back to the
   top every time somebody reacts is a feed people stop reacting on. */
async function react(type, id, emoji) {
  let result;
  try { result = await api(`${boardApi()}/community/react/${type}/${id}`, { method: 'POST', body: { emoji } }); }
  catch (error) { return showToast(error.message, 'error'); }
  applyReactions(type, id, result.reactions);
  if (state.communityThread?.id === id) state.communityThread.reactions = result.reactions;
}

function bindReactions(root = document) {
  root.querySelectorAll('[data-react]').forEach((button) => {
    if (button.dataset.bound) return;
    button.dataset.bound = '1';
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      react(button.dataset.react, button.dataset.id, button.dataset.emoji);
    });
  });
  root.querySelectorAll('[data-react-open]').forEach((button) => {
    if (button.dataset.bound) return;
    button.dataset.bound = '1';
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      openReactionPicker(button, button.dataset.reactOpen, button.dataset.id);
    });
  });
}

/* A small row of emoji anchored to the button that opened it. Closes on the next
   click anywhere, which is what people expect of something this light. */
function openReactionPicker(anchor, type, id) {
  document.querySelector('.rx-pop')?.remove();
  const pop = document.createElement('div');
  pop.className = 'rx-pop';
  pop.innerHTML = REACTIONS.map((emoji) => `<button data-pick="${emoji}">${emoji}</button>`).join('');
  document.body.append(pop);

  const box = anchor.getBoundingClientRect();
  const width = pop.offsetWidth;
  // Kept on screen: near the button, but never hanging off either edge.
  pop.style.left = `${Math.min(Math.max(8, box.left), window.innerWidth - width - 8)}px`;
  pop.style.top = box.top > 260 ? `${box.top - pop.offsetHeight - 8}px` : `${box.bottom + 8}px`;

  pop.querySelectorAll('[data-pick]').forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    pop.remove();
    react(type, id, button.dataset.pick);
  }));
  setTimeout(() => document.addEventListener('click', () => pop.remove(), { once: true }), 0);
}

/* The drafted reply.
   ------------------------------------------------------------------
   Written when the post is first opened and kept, so opening it twice does not
   draft it twice. It sits above the box rather than inside it: a draft that
   fills the box is a draft you have to delete before you can disagree with it,
   and the point is that using it is a choice.

   Never rendered for a student — this whole function is behind an admin check
   at the one call site, and the field it reads is stripped from every student
   payload on the server as well. */
/**
 * Let a text box grow to fit what is in it.
 *
 * A fixed row count is right for an empty box and wrong the moment there is
 * anything in it: a comment of any length gets a scrollbar and a three-line
 * window onto itself. Capped, so a very long reply does not push the buttons off
 * the screen — past that it does scroll, which by then is the lesser evil.
 */
function autoGrow(field, { min = 2, max = 14 } = {}) {
  if (!field) return;
  /* Counted rather than measured. The obvious implementation reads scrollHeight
     after resetting the height, and in this dialog that reports a figure from
     the surrounding layout rather than from the text — an empty box claiming to
     need three hundred pixels. Rows are a native property of a textarea, need no
     measurement, and cannot be thrown off by whatever the box happens to sit in.

     Wrapping is estimated from the column width, which is what makes a single
     long paragraph grow rather than sitting on one row with a scrollbar. */
  const columns = Math.max(20, Math.floor(field.clientWidth / 8) || 60);
  const lines = String(field.value || '').split('\n')
    .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / columns)), 0);
  field.rows = Math.min(Math.max(lines, min), max);
}

/** Every box that should grow as it is typed into. */
function bindAutoGrow(root = document) {
  root.querySelectorAll('textarea[data-grow]').forEach((field) => {
    if (field.dataset.growBound) return;
    field.dataset.growBound = '1';
    field.addEventListener('input', () => autoGrow(field));
    autoGrow(field);
  });
}

async function loadReplyDraft(threadId, { regenerate = false } = {}) {
  const holder = document.getElementById('reply-draft');
  if (!holder) return;
  holder.innerHTML = `<p class="muted small">${regenerate ? 'Drafting again…' : 'Drafting a reply…'}</p>`;
  let result;
  try { result = await api(`/api/admin/community/thread/${threadId}/draft`, { method: 'POST', body: { regenerate } }); }
  catch (error) {
    holder.innerHTML = `<div class="rd-fail">${escapeHtml(error.message)}</div>`;
    return;
  }
  /* Switched off under Feedback drafting: no box at all, since there is no
     draft to show and nothing to try again. */
  if (result.state === 'off') {
    holder.remove();
    return;
  }
  if (result.state !== 'drafted' || !result.draft) {
    holder.innerHTML = `<div class="rd-fail">No draft this time. Write your own, or
      <button class="text-link" data-redraft="1">try again</button>.</div>`;
  } else {
    holder.innerHTML = `<div class="rd-head">
        <span>Suggested reply</span>
        <span class="rd-tools">
          <button class="text-link" data-use-draft="1">Edit this</button>
          <button class="text-link" data-redraft="1">Draft again</button>
        </span>
      </div>
      <div class="rd-body">${escapeHtml(result.draft).replace(/\n/g, '<br>')}</div>`;
  }
  holder.querySelector('[data-use-draft]')?.addEventListener('click', () => {
    const box = document.getElementById('reply-body');
    if (!box) return;
    box.value = result.draft;
    /* Grown to fit before it is scrolled to, because a five-line draft dropped
       into a three-line box shows a third of itself and hides the rest behind a
       scrollbar — which is no way to edit something you are about to send under
       your own name. */
    autoGrow(box);
    box.focus();
    // Cursor at the end, because the first thing anybody does is edit it.
    box.setSelectionRange(box.value.length, box.value.length);
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    /* The panel has done its job. Leaving the draft on screen beside a box that
       now contains the same words invites editing the wrong one. */
    holder.classList.add('is-used');
    holder.querySelector('.rd-body')?.classList.add('hidden');
    const head = holder.querySelector('.rd-head span');
    if (head) head.textContent = 'Moved into your comment below';
  });
  holder.querySelector('[data-redraft]')?.addEventListener('click', () => loadReplyDraft(threadId, { regenerate: true }));
}

/* Recording a reply.
   ------------------------------------------------------------------
   Held in memory until the comment is sent, because the comment it belongs to
   does not exist until then. One action from the teacher's side: record, then
   press Comment. */
let pendingReplyAudio = null;
let replyRecording = null;

function replyRecorder() {
  if (!voiceSupported()) return '';
  return `<span class="rr">
    <button type="button" class="btn small" id="rr-btn">${svg.mic} Voice note</button>
    <span class="rr-status" id="rr-status"></span>
  </span>`;
}

function bindReplyRecorder() {
  const button = document.getElementById('rr-btn');
  if (!button) return;
  const status = document.getElementById('rr-status');

  button.addEventListener('click', async () => {
    if (replyRecording) {
      const { blob, seconds } = await replyRecording.stop();
      replyRecording = null;
      button.classList.remove('is-recording');
      if (seconds < 0.6) {
        pendingReplyAudio = null;
        status.textContent = '';
        button.innerHTML = `${svg.mic} Voice note`;
        return showToast('That recording was too short.', 'error');
      }
      pendingReplyAudio = { blob, seconds: Math.round(seconds) };
      button.innerHTML = `${svg.mic} Re-record`;
      status.innerHTML = `${fmtDuration(seconds)} ready <button type="button" class="text-link" id="rr-drop">remove</button>`;
      document.getElementById('rr-drop').addEventListener('click', () => {
        pendingReplyAudio = null;
        status.textContent = '';
        button.innerHTML = `${svg.mic} Voice note`;
      });
      return;
    }
    try {
      replyRecording = await startRecording({
        onTick: (seconds) => { status.textContent = fmtDuration(seconds); },
      });
      button.classList.add('is-recording');
      button.innerHTML = `${svg.stop} Stop`;
    } catch (error) { showToast(error.message, 'error'); }
  });
}

async function updateThread(threadId, body) {
  try {
    await api(`/api/admin/community/thread/${threadId}`, { method: 'PATCH', body });
    await openThread(threadId);
    await reloadBoard();
  } catch (error) { showToast(error.message, 'error'); }
}

function openCategoryModal() {
  const categories = state.community?.categories || [];
  modal({
    title: 'Categories',
    subtitle: 'What a post can be filed under.',
    body: `<div class="category-list">${categories.map((row) => `<div class="category-row">
        <strong>${escapeHtml(row.name)}</strong>
        <span class="muted small">${row.thread_count} post${row.thread_count === 1 ? '' : 's'}</span>
        <button class="btn small danger" data-delete-category="${row.id}">Delete</button>
      </div>`).join('') || '<p class="muted small">No categories yet.</p>'}</div>
      <form id="category-form" class="stack-top"><div class="form-field"><label>Add a category</label><input name="name" maxlength="40" placeholder="Pronunciation"></div></form>
      <p class="muted small">Deleting a category leaves its posts where they are; they simply become uncategorised.</p>`,
    footer: `<button class="btn" data-close-modal>Done</button><button class="btn primary" id="add-category">Add</button>`,
    onOpen() {
      document.getElementById('add-category').addEventListener('click', async () => {
        const name = String(new FormData(document.getElementById('category-form')).get('name') || '').trim();
        if (!name) return showToast('Give the category a short name.', 'error');
        try {
          await api(`/api/admin/community/${state.communityClassId}/categories`, { method: 'POST', body: { name } });
          closeModal(); await reloadBoard(); showToast('Category added');
        } catch (error) { showToast(error.message, 'error'); }
      });
      modalRoot.querySelectorAll('[data-delete-category]').forEach((button) => button.addEventListener('click', async () => {
        try {
          await api(`/api/admin/community/categories/${button.dataset.deleteCategory}`, { method: 'DELETE' });
          closeModal(); await reloadBoard(); showToast('Category deleted');
        } catch (error) { showToast(error.message, 'error'); }
      }));
    },
  });
}

/* Wiring shared by both roles, called from bindAdminView and bindStudentView so
   neither has to know how the feed is put together. */
function bindFeed() {
  document.getElementById('open-composer')?.addEventListener('click', openComposer);
  document.getElementById('manage-categories')?.addEventListener('click', openCategoryModal);
  document.getElementById('open-schedule-plan')?.addEventListener('click', openSchedulePlan);
  document.querySelectorAll('[data-board-category]').forEach((button) => button.addEventListener('click', () => {
    state.boardCategoryId = button.dataset.boardCategory || null;
    reloadBoard();
  }));
  document.querySelectorAll('[data-board-sort]').forEach((button) => button.addEventListener('click', () => {
    state.boardSort = button.dataset.boardSort;
    reloadBoard();
  }));
  /* Open and closed are already in hand, so this redraws rather than reloading. */
  document.querySelectorAll('[data-board-state]').forEach((button) => button.addEventListener('click', () => {
    state.boardState = button.dataset.boardState || null;
    renderAdmin();
  }));
  document.querySelectorAll('[data-open-thread]').forEach((card) => card.addEventListener('click', (event) => {
    // The like button and any attachment link live inside the card, so neither
    // should also open it.
    if (event.target.closest('.rx-row') || event.target.closest('a')) return;
    openThread(card.dataset.openThread);
  }));
  bindReactions(document);
}

/* The weekly class link. Lives on the class rather than on each week, because a
   recurring meeting has one link for the term and asking again every week is a
   weekly chance to forget. */
/* Everything about one class in one place: the link, whether it has a board,
   which courses it carries, the extra sittings, and how far people have got
   through the recordings. It was a link-only dialog before, which meant the rest
   had nowhere to live. */
async function openClassSetupModal(classId) {
  let setup;
  try { setup = await api(`/api/admin/classes/${classId}/setup`); }
  catch (error) { return showToast(error.message, 'error'); }
  const klass = setup.class;

  // Kept so a row can be turned into an editor without asking the server again.
  state.classSessions = setup.sessions;

  modal({
    title: 'Class setup',
    subtitle: classLabel(klass),
    wide: true,
    body: `<form id="class-setup-form" class="setup">
      <section class="setup-block">
        <h4>Class link</h4>
        <div class="form-field"><label>Join address</label><input name="joinUrl" type="url" value="${escapeHtml(klass.join_url || '')}" placeholder="https://us02web.zoom.us/j/..."></div>
        <div class="form-field"><label>Note, optional</label><input name="joinNote" maxlength="200" value="${escapeHtml(klass.join_note || '')}" placeholder="Passcode 4821"></div>
        <p class="muted small">Students see a Join button on every page as soon as this is set, with a countdown from twelve hours before the class and until two hours after it starts. Clearing the address removes the banner rather than leaving a button that goes nowhere.</p>
      </section>

      <section class="setup-block">
        <h4>When the course runs</h4>
        <div class="inline-fields">
          <div class="form-field"><label>First day</label><input type="date" name="startsOn" value="${String(klass.starts_on || '').slice(0, 10)}"></div>
          <div class="form-field"><label>Last day</label><input type="date" name="endsOn" value="${String(klass.ends_on || '').slice(0, 10)}"></div>
        </div>
        <p class="muted small">Weekly check-ins are only created inside these dates. Without them the portal makes weeks around today, which is how a course set up in August ends up showing students weeks in August.</p>
      </section>

      <section class="setup-block">
        <h4>Class dates</h4>
        <p class="muted small">Every ${escapeHtml(DAY_NAMES[klass.day_of_week] || 'week')} in the term. Switch off the weeks the class does not meet — bank holidays and mid-terms are marked, but the decision is yours.</p>
        <div id="class-dates">${classDateList(klass, setup.dateChanges || [])}</div>
      </section>

      <section class="setup-block">
        <h4>Community</h4>
        <label class="check-row"><input type="checkbox" name="hasCommunity" ${klass.has_community ? 'checked' : ''}> This class has a board</label>
        <p class="muted small">Turned off, Community disappears from these students’ menu entirely. Anything already posted is kept and comes back if it is turned on again.</p>
      </section>

      <section class="setup-block">
        <h4>Courses</h4>
        ${setup.courses.length ? `<div class="class-picker">${setup.courses.map((course) => `
          <label class="check-row ${course.open_to_all ? 'is-fixed' : ''}">
            <input type="checkbox" name="courseIds" value="${course.id}" ${course.enrolled || course.open_to_all ? 'checked' : ''} ${course.open_to_all ? 'disabled' : ''}>
            ${escapeHtml(course.title)}${course.open_to_all ? ' <span class="pill">Every class</span>' : ''}
          </label>`).join('')}</div>` : '<p class="muted small">No courses yet.</p>'}
      </section>
    </form>

    <section class="setup-block">
      <h4>Extra sessions</h4>
      <p class="muted small">A second evening that week, a catch-up, a moved class. Whichever comes first — this or the weekly slot — is the one students are shown, and a session with its own link uses that instead of the class link.</p>
      <div id="session-list">${sessionRows(setup.sessions, klass.timezone)}</div>
      <form id="session-form" class="session-form">
        <div class="form-field"><label>Date and time</label><input name="startsAt" type="datetime-local" required></div>
        <div class="form-field"><label>Minutes</label><input name="durationMinutes" type="number" value="90" min="15" max="480"></div>
        <div class="form-field"><label>Label, optional</label><input name="label" maxlength="120" placeholder="Catch-up session"></div>
        <div class="form-field"><label>Link, optional</label><input name="joinUrl" type="url" placeholder="Leave empty to use the class link"></div>
        <button type="submit" class="btn">Add session</button>
      </form>
    </section>

    <section class="setup-block">
      <h4>Recordings watched</h4>
      ${setup.recordings.length ? `<div class="table-wrap"><table class="data-table compact">
        <thead><tr><th>Student</th><th>Watched</th><th></th></tr></thead>
        <tbody>${setup.recordings.map((row) => `<tr>
          <td>${escapeHtml(row.name)}</td>
          <td>${row.completed_count} of ${row.lesson_count}</td>
          <td class="pct-cell"><div class="cc-bar"><span style="width:${row.percent}%"></span></div><b>${row.percent}%</b></td>
        </tr>`).join('')}</tbody></table></div>`
        : '<p class="muted small">Nobody is in this class yet, or it has no recordings.</p>'}
    </section>`,
    footer: `<button class="btn" data-close-modal>Close</button><button class="btn primary" id="save-class-setup">Save</button>`,
    onOpen() {
      /* Redrawn a row at a time. The whole list is thirty-nine weeks, and
         rebuilding it on every click would lose the scroll position and any
         half-typed date in another row. */
      const dates = document.getElementById('class-dates');
      const changesFor = () => [...dates.querySelectorAll('[data-date-row]')]
        .map((row) => {
          const chosen = row.querySelector('.date-kind.on')?.dataset.dateKind || 'running';
          if (chosen === 'running') return null;
          const moved = row.querySelector('[data-date-moved]')?.value;
          return {
            onDate: row.dataset.dateRow,
            kind: chosen,
            movedTo: chosen === 'moved' && moved ? fromZonedInput(moved, klass.timezone) : null,
          };
        })
        .filter(Boolean);

      const recount = () => {
        const total = dates.querySelectorAll('[data-date-row]').length;
        const gone = changesFor().filter((change) => change.kind !== 'moved').length;
        const count = document.getElementById('class-date-count');
        if (count) count.textContent = String(total - gone);
      };

      dates?.addEventListener('click', (event) => {
        const button = event.target.closest('[data-date-kind]');
        if (!button) return;
        const date = button.dataset.for;
        const row = dates.querySelector(`[data-date-row="${date}"]`);
        const existing = changesFor().find((change) => change.onDate === date);
        const kind = button.dataset.dateKind;
        row.outerHTML = classDateRow(
          klass, date,
          kind === 'running' ? null : { kind, movedTo: existing?.movedTo || null },
          date < new Date().toISOString().slice(0, 10),
        );
        recount();
        // A week that has just been moved needs a date, so ask for it at once.
        if (kind === 'moved') dates.querySelector(`[data-date-moved="${date}"]`)?.focus();
      });
      dates?.addEventListener('change', (event) => {
        if (event.target.matches('[data-date-moved]')) recount();
      });

      document.getElementById('save-class-setup').addEventListener('click', async () => {
        const form = document.getElementById('class-setup-form');
        const data = new FormData(form);
        try {
          await api(`/api/admin/classes/${classId}`, {
            method: 'PATCH',
            body: {
              joinUrl: String(data.get('joinUrl') || '').trim(),
              joinNote: String(data.get('joinNote') || '').trim(),
              hasCommunity: form.hasCommunity.checked,
              startsOn: String(data.get('startsOn') || '') || null,
              endsOn: String(data.get('endsOn') || '') || null,
              // Courses open to every class are ticked and disabled, so they
              // never appear here — which is right, they are not enrolments.
              courseIds: data.getAll('courseIds'),
            },
          });
          /* Sent whole, after the class itself, because the term dates decide
             which dates exist at all — saving the skips first could file them
             against a term that is about to change. */
          const list = document.getElementById('class-dates');
          if (list?.querySelector('[data-date-row]')) {
            const changes = changesFor();
            /* A week marked as moved with no date would leave students with a
               changed week and no answer about when it is. */
            const homeless = changes.find((change) => change.kind === 'moved' && !change.movedTo);
            if (homeless) {
              document.querySelector(`[data-date-moved="${homeless.onDate}"]`)?.focus();
              return showToast('Give the moved class a new date and time.', 'error');
            }
            await api(`/api/admin/classes/${classId}/date-changes`, { method: 'PUT', body: { changes } });
          }
          closeModal(); await renderAdmin(); showToast('Class saved');
        } catch (error) { showToast(error.message, 'error'); }
      });

      document.getElementById('session-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const data = new FormData(event.target);
        if (!data.get('startsAt')) return showToast('Pick a date and time.', 'error');
        try {
          await api(`/api/admin/classes/${classId}/sessions`, {
            method: 'POST',
            body: {
              /* Read as the class's wall clock. This used to be
                 new Date(...), which reads the typed time as the browser's — so
                 a session added from anywhere but Ireland landed at the wrong
                 hour, and nobody would have found out until nobody turned up. */
              startsAt: fromZonedInput(String(data.get('startsAt')), klass.timezone),
              durationMinutes: Number(data.get('durationMinutes')) || 90,
              label: String(data.get('label') || '').trim(),
              joinUrl: String(data.get('joinUrl') || '').trim(),
            },
          });
          event.target.reset();
          await refreshSessions(classId);
          showToast('Session added');
        } catch (error) { showToast(error.message, 'error'); }
      });

      bindSessionRows(classId, klass.timezone);
    },
  });
}

/* Every sitting of the weekly class, so the exceptions can be picked by eye.
   ------------------------------------------------------------------
   Modelled on the check-in scheduler, which had the same problem and solved it
   the same way: a term is a list somebody reads down, ticking off the weeks that
   are not happening. Doing it any other way means remembering which Monday is
   the October bank holiday, which nobody does reliably.

   The holidays are marked but nothing is switched off automatically — a course
   that deliberately runs through a bank holiday is a normal thing, and the
   portal has no business overruling it. */
function classDateList(klass, changes = []) {
  if (!klass.starts_on || !klass.ends_on) {
    return `<p class="muted small">Set the first and last day of the course above, and every class date appears here.</p>`;
  }
  const byDate = new Map(changes.map((change) => [String(change.onDate).slice(0, 10), change]));
  const dates = classDatesFor(klass);
  if (!dates.length) return '<p class="muted small">No class dates fall inside those dates.</p>';

  const today = new Date().toISOString().slice(0, 10);
  return `<ul class="date-list">${dates.map((date) => classDateRow(klass, date, byDate.get(date), date < today)).join('')}</ul>
  <p class="muted small date-count"><strong id="class-date-count">${dates.length - [...byDate.values()].filter((c) => c.kind !== 'moved').length}</strong> of ${dates.length} weeks running live.</p>`;
}

/* One week, and what is happening to it.
   ------------------------------------------------------------------
   Four states rather than a switch, because a week that is off, a week replaced
   by a recording and a week that has moved are three different messages to a
   student — not one absence with a note attached. */
function classDateRow(klass, date, change, past) {
  const kind = change?.kind || 'running';
  const marks = holidaysInWeek(mondayOf(date)).filter((mark) => mark.date === date);
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-IE', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  });

  const said = {
    running: `${String(klass.start_time).slice(0, 5)} · as usual`,
    skipped: 'No class this week',
    recorded: 'Pre-recorded — students watch the recording',
    moved: change?.movedTo
      ? `Moved to ${new Date(change.movedTo).toLocaleString('en-IE', {
          weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
          timeZone: klass.timezone || 'Europe/Dublin',
        })}`
      : 'Moved — needs a new date',
  }[kind];

  return `<li class="date-row is-${kind} ${past ? 'is-past' : ''}" data-date-row="${date}">
    <div class="date-copy">
      <strong>${escapeHtml(day)}</strong>
      <span>${escapeHtml(said)}</span>
    </div>
    ${marks.length ? `<span class="date-mark">${marks.map((mark) => escapeHtml(mark.name)).join(' · ')}</span>` : ''}
    <div class="date-kinds" role="radiogroup" aria-label="What happens on ${escapeHtml(day)}">
      ${[['running', 'On'], ['recorded', 'Recorded'], ['moved', 'Moved'], ['skipped', 'Off']]
        .map(([value, label]) => `<button type="button" class="date-kind ${kind === value ? 'on' : ''}"
          role="radio" aria-checked="${kind === value}" data-date-kind="${value}" data-for="${date}">${label}</button>`).join('')}
    </div>
    ${kind === 'moved' ? `<div class="date-moved">
      <label>New date and time</label>
      <input type="datetime-local" data-date-moved="${date}"
        value="${escapeHtml(change?.movedTo ? toZonedInput(change.movedTo, klass.timezone) : '')}">
    </div>` : ''}
  </li>`;
}

/** Every date the weekly class falls on, between the first and last day. */
function classDatesFor(klass) {
  const dates = [];
  // Stepped at midday UTC so a summer-time boundary cannot skip or repeat one.
  const cursor = new Date(`${String(klass.starts_on).slice(0, 10)}T12:00:00Z`);
  const end = new Date(`${String(klass.ends_on).slice(0, 10)}T12:00:00Z`);
  // Forward to the first sitting on or after the first day.
  const wanted = Number(klass.day_of_week);
  while (((cursor.getUTCDay() + 6) % 7) + 1 !== wanted) cursor.setUTCDate(cursor.getUTCDate() + 1);
  while (cursor <= end && dates.length < 200) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return dates;
}

/** The Monday of the week a date falls in, for looking up what is on that week. */
function mondayOf(date) {
  const at = new Date(`${date}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() - ((at.getUTCDay() + 6) % 7));
  return at.toISOString().slice(0, 10);
}


/* An extra sitting, past or future. A cancelled one stays on the list, struck
   through, so it is clear it was called off rather than never entered. */
function sessionRows(sessions = [], timezone = 'Europe/Dublin') {
  if (!sessions.length) return '<p class="muted small">No extra sessions.</p>';
  return `<ul class="session-list">${sessions.map((session) => {
    const when = new Date(session.starts_at);
    const past = when.getTime() < Date.now();
    // The class timezone, so somebody setting this up from abroad is reading
    // the hour their students will turn up at.
    const day = when.toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: timezone });
    const time = when.toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit', timeZone: timezone });
    return `<li class="session-row ${session.cancelled ? 'is-cancelled' : ''} ${past ? 'is-past' : ''}"
      data-session-row="${session.id}">
      <div class="session-when">
        <strong>${escapeHtml(day)}</strong>
        <span>${escapeHtml(time)} · ${session.duration_minutes} min</span>
      </div>
      <div class="session-meta">
        ${session.label ? `<span>${escapeHtml(session.label)}</span>` : ''}
        ${session.join_url ? '<span class="pill green">Own link</span>' : ''}
        ${session.cancelled ? '<span class="pill">Cancelled</span>' : ''}
      </div>
      <div class="session-actions">
        <button type="button" class="btn small" data-session-edit="${session.id}">Edit</button>
        ${session.cancelled
          ? `<button type="button" class="btn small" data-session-restore="${session.id}">Restore</button>`
          : `<button type="button" class="btn small" data-session-cancel="${session.id}">Cancel</button>`}
        <button type="button" class="btn small danger" data-session-delete="${session.id}">Delete</button>
      </div>
    </li>`;
  }).join('')}</ul>`;
}

/* Editing one, in the row it is already in.
   ------------------------------------------------------------------
   Class setup is itself a dialog, and opening another over it would replace it —
   the whole panel, with the unsaved link and course ticks in it, gone to change
   a time. So the row turns into the same four fields the add form uses, and
   turns back when it is done. */
function sessionEditRow(session, timezone) {
  /* datetime-local wants the wall clock at the class, not at whoever is looking.
     Built from the parts rather than by slicing an ISO string, which would show
     UTC and quietly move every session by an hour each summer. */
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(session.starts_at))
    .reduce((all, part) => ({ ...all, [part.type]: part.value }), {});
  const local = `${parts.year}-${parts.month}-${parts.day}T${parts.hour === '24' ? '00' : parts.hour}:${parts.minute}`;

  return `<li class="session-row is-editing" data-session-row="${session.id}">
    <form class="session-form session-edit" data-session-save="${session.id}">
      <div class="form-field"><label>Date and time</label>
        <input name="startsAt" type="datetime-local" value="${escapeHtml(local)}" required></div>
      <div class="form-field"><label>Minutes</label>
        <input name="durationMinutes" type="number" value="${session.duration_minutes}" min="15" max="480"></div>
      <div class="form-field"><label>Label</label>
        <input name="label" maxlength="120" value="${escapeHtml(session.label || '')}" placeholder="Catch-up session"></div>
      <div class="form-field"><label>Link</label>
        <input name="joinUrl" type="url" value="${escapeHtml(session.join_url || '')}" placeholder="Leave empty to use the class link"></div>
      <div class="session-edit-actions">
        <button type="button" class="btn small" data-session-cancel-edit="1">Cancel</button>
        <button type="submit" class="btn small primary">Save</button>
      </div>
    </form>
  </li>`;
}


async function refreshSessions(classId) {
  const setup = await api(`/api/admin/classes/${classId}/setup`);
  state.classSessions = setup.sessions;
  document.getElementById('session-list').innerHTML = sessionRows(setup.sessions, setup.class.timezone);
  bindSessionRows(classId, setup.class.timezone);
}

function bindSessionRows(classId, timezone = 'Europe/Dublin') {
  const list = document.getElementById('session-list');
  if (!list) return;
  const act = async (id, body) => {
    try {
      await api(`/api/admin/classes/${classId}/sessions/${id}`, { method: 'PATCH', body });
      await refreshSessions(classId);
    } catch (error) { showToast(error.message, 'error'); }
  };

  list.querySelectorAll('[data-session-cancel]').forEach((button) =>
    button.addEventListener('click', () => act(button.dataset.sessionCancel, { cancelled: true })));
  list.querySelectorAll('[data-session-restore]').forEach((button) =>
    button.addEventListener('click', () => act(button.dataset.sessionRestore, { cancelled: false })));

  list.querySelectorAll('[data-session-edit]').forEach((button) => button.addEventListener('click', () => {
    const session = (state.classSessions || []).find((row) => row.id === button.dataset.sessionEdit);
    if (!session) return;
    /* One at a time. Two rows open at once is two sets of unsaved changes and no
       way to tell which is which. */
    closeSessionEdits(classId, timezone);
    const row = list.querySelector(`[data-session-row="${session.id}"]`);
    row.outerHTML = sessionEditRow(session, timezone);
    bindSessionEdit(classId, timezone, session.id);
  }));

  list.querySelectorAll('[data-session-delete]').forEach((button) => button.addEventListener('click', async () => {
    const ok = await askConfirm({ title: 'Delete this session?', message: 'Students will no longer see it.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api(`/api/admin/classes/${classId}/sessions/${button.dataset.sessionDelete}`, { method: 'DELETE' });
      await refreshSessions(classId);
    } catch (error) { showToast(error.message, 'error'); }
  }));
}

/** Put any open editor back to a plain row, discarding what was in it. */
function closeSessionEdits(classId, timezone) {
  const list = document.getElementById('session-list');
  list?.querySelectorAll('.session-row.is-editing').forEach((row) => {
    const session = (state.classSessions || []).find((item) => item.id === row.dataset.sessionRow);
    if (!session) return;
    row.outerHTML = sessionRows([session], timezone)
      .replace('<ul class="session-list">', '').replace('</ul>', '');
  });
  bindSessionRows(classId, timezone);
}

function bindSessionEdit(classId, timezone, sessionId) {
  const form = document.querySelector(`[data-session-save="${sessionId}"]`);
  if (!form) return;

  form.querySelector('[data-session-cancel-edit]').addEventListener('click', () => {
    closeSessionEdits(classId, timezone);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const when = String(data.get('startsAt') || '');
    if (!when) return showToast('Pick a date and time.', 'error');
    try {
      await api(`/api/admin/classes/${classId}/sessions/${sessionId}`, {
        method: 'PATCH',
        body: {
          /* Read as the class's wall clock, not the browser's — the same
             conversion the rest of this screen uses. */
          startsAt: fromZonedInput(when, timezone),
          durationMinutes: Number(data.get('durationMinutes')) || 90,
          label: String(data.get('label') || '').trim(),
          joinUrl: String(data.get('joinUrl') || '').trim(),
        },
      });
      await refreshSessions(classId);
      showToast('Session updated');
    } catch (error) { showToast(error.message, 'error'); }
  });
}

/* Who can run this place.
   ------------------------------------------------------------------
   Behind a super administrator check on the server, because creating an
   administrator hands somebody every other action in the application. An
   ordinary admin account being compromised should stop at what that account
   could already see. */
function adminsView() {
  const rows = state.admins?.admins || [];
  const me = state.admins?.me;
  return `${pageHeader('Administrators', 'Who can run this place',
    'An administrator can do everything on this portal. A super administrator can also create and suspend others.',
    '<button class="btn primary" id="add-admin">Add an administrator</button>')}
    <section class="card table-wrap">
      <table class="data-table">
        <thead><tr><th>Name</th><th>Email</th><th>Access</th><th>Last signed in</th><th></th></tr></thead>
        <tbody>${rows.map((row) => `<tr class="${row.active ? '' : 'is-withdrawn'}">
          <td><strong>${escapeHtml(row.name)}</strong>${row.id === me ? ' <span class="pill">You</span>' : ''}</td>
          <td>${escapeHtml(row.email)}</td>
          <td>
            <span class="pill ${row.is_super_admin ? 'green' : ''}">${row.is_super_admin ? 'Super admin' : 'Admin'}</span>
            ${row.active ? '' : '<span class="pill red">Suspended</span>'}
            ${row.must_change_password ? '<span class="pill orange">Invite pending</span>' : ''}
          </td>
          <td class="muted small">${row.last_login_at ? escapeHtml(fmtDate(row.last_login_at, { dateStyle: 'medium' })) : 'Never'}</td>
          <td><div class="row-actions">
            ${row.id === me
              ? '<span class="muted small">You cannot change your own access</span>'
              : `<button class="btn small" data-admin-super="${row.id}" data-on="${row.is_super_admin}">${row.is_super_admin ? 'Make ordinary admin' : 'Make super admin'}</button>
                 <button class="btn small ${row.active ? 'danger' : ''}" data-admin-active="${row.id}" data-on="${row.active}">${row.active ? 'Suspend' : 'Restore'}</button>`}
          </div></td>
        </tr>`).join('')}</tbody>
      </table>
    </section>
    <p class="muted small stack-top">Suspending somebody signs them out everywhere immediately. The last super administrator cannot be suspended or demoted — promote somebody else first, so there is always a way back in.</p>`;
}

function openAdminModal() {
  modal({
    title: 'Add an administrator',
    subtitle: 'They get the same invitation a student does: a temporary password, changed on first sign-in.',
    body: `<form id="admin-form">
      <div class="form-field"><label>Full name</label><input name="name" required></div>
      <div class="form-field"><label>Email</label><input name="email" type="email" required></div>
      <label class="check-row"><input type="checkbox" name="superAdmin"> Also a super administrator</label>
      <p class="muted small">A super administrator can create and suspend other administrators. Leave this off unless they need it.</p>
    </form>`,
    footer: '<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="save-admin">Create and send the invitation</button>',
    onOpen() {
      document.getElementById('save-admin').addEventListener('click', async () => {
        const form = document.getElementById('admin-form');
        const data = new FormData(form);
        try {
          const created = await api('/api/admin/admins', {
            method: 'POST',
            body: {
              name: String(data.get('name') || '').trim(),
              email: String(data.get('email') || '').trim(),
              superAdmin: form.superAdmin.checked,
            },
          });
          closeModal();
          await renderAdmin();
          showToast(created.emailStatus === 'sent'
            ? 'Administrator created and their login emailed'
            : 'Administrator created, but the invitation email failed to send');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

function attendanceView() {
  return `${pageHeader('Attendance', 'Who was in the class', 'Read from Zoom after every class, or uploaded as a CSV.')}
    <section class="card" id="zoom-attendance-card"><div class="card-header"><div><h2>From Zoom</h2><p>Each class\u2019s Zoom link names its webinar. After every class Zoom\u2019s report of who was there, and for how long, is read into the tracker: thirty minutes or more counts as live.</p></div>
      <div class="card-actions"><button class="btn small" id="zoom-att-sync">Sync new sittings</button></div></div>
    <div class="card-body" id="zoom-attendance"><p class="muted small">Asking the portal what Zoom has seen\u2026</p></div></section>
    <section class="card" style="max-width:760px"><div class="card-header"><div><h2>Attendance CSV</h2><p>For a class with no Zoom link, or a one-off. Students are matched by email first, then by exact name.</p></div></div>
    <form class="card-body" id="attendance-form">
      <div class="form-field"><label>Class</label><select name="classId" id="attendance-class" required>${state.classes.map((klass) => `<option value="${klass.id}">${escapeHtml(classLabel(klass))}</option>`).join('')}</select></div>
      <div class="form-field"><label>Teaching week</label><select name="weekId" id="attendance-week" required><option value="">Choose a class first</option></select></div>
      <div class="form-field"><label>Minutes required for attended live</label><input type="number" name="liveThresholdMinutes" value="30" min="1" required></div>
      <div class="form-field"><label>Attendance CSV</label><input type="file" name="file" accept=".csv,text/csv" required></div>
      <button class="btn primary" type="submit">Import attendance</button>
    </form></section>`;
}

/* What has gone out, and a way to stop it.
   ------------------------------------------------------------------
   On the screen rather than only in a log, because the question "is this thing
   sending more than it should" was asked after the fact once and the only way
   to answer it was to read code. The switch is beside the number for the same
   reason: by the time somebody has found out, they want to act, not file an
   issue. */
/* Sending this week's check-in reminder by hand.
   ------------------------------------------------------------------
   The count comes first and the button says it, because this is the one control
   on the screen that reaches people outside the portal and cannot be taken
   back. A number somebody has to read before pressing is most of what stops an
   accident.

   Anybody already reminded this week is named separately rather than hidden,
   since sending twice is sometimes exactly what is wanted and sometimes a
   mistake, and only the person pressing knows which. */
async function openCheckinReminderModal() {
  let preview;
  try { preview = await api('/api/admin/reminders/checkin-preview'); }
  catch (error) { return showToast(error.message, 'error'); }

  if (!preview.total) {
    return modal({
      title: 'Nobody to remind',
      subtitle: 'Everybody with an open check-in has done it.',
      body: '<p class="muted small">A reminder only goes to somebody whose check-in is open and not yet submitted. There is nobody in that position right now.</p>',
      footer: '<button class="btn primary" data-close-modal>Close</button>',
    });
  }

  const fresh = preview.total - preview.alreadyReminded;
  modal({
    title: `Remind ${preview.total} student${preview.total === 1 ? '' : 's'}?`,
    subtitle: 'They have an open check-in they have not done yet.',
    body: `
      <p class="muted small">This sends straight away. It goes only to students whose check-in is open and still unsubmitted, so nobody is chased for work they have handed in.</p>
      ${preview.alreadyReminded ? `<div class="notice warning stack-top">
        <strong>${preview.alreadyReminded} of them already had a reminder for this week.</strong>
        <span>Sending now means a second one. That is sometimes the point, and sometimes not, so it is worth a look at the list below first.</span>
      </div>` : ''}
      <div class="card table-wrap stack-top"><table class="data-table compact"><thead><tr>
        <th>Student</th><th>Week</th><th>Closes</th><th></th>
      </tr></thead><tbody>
        ${preview.students.map((row) => `<tr>
          <td>${escapeHtml(row.name)}</td>
          <td>${escapeHtml(fmtWeek(row.week))}</td>
          <td>${escapeHtml(fmtDate(row.closes, { time: true, weekday: true, dateStyle: 'short' }))}</td>
          <td>${row.alreadyReminded ? '<span class="pill orange">Already reminded</span>' : ''}</td>
        </tr>`).join('')}
      </tbody></table></div>`,
    footer: `<button class="btn" data-close-modal>Cancel</button>
      <button class="btn primary" id="confirm-checkin-now">Send to ${preview.total} student${preview.total === 1 ? '' : 's'}${preview.alreadyReminded ? ` (${fresh} for the first time)` : ''}</button>`,
    onOpen() {
      const button = document.getElementById('confirm-checkin-now');
      button.addEventListener('click', async () => {
        button.disabled = true;
        button.textContent = 'Sending…';
        try {
          const result = await api('/api/admin/reminders/checkin-now', { method: 'POST', body: {} });
          closeModal();
          showToast(`Reminder sent to ${result.sent} student${result.sent === 1 ? '' : 's'}`);
          loadEmailPause();
        } catch (error) {
          button.disabled = false;
          button.textContent = 'Send';
          showToast(error.message, 'error');
        }
      });
    },
  });
}

/* The audit card: every homework and check-in reminder of the last month,
   against who had already handed in when it went. The number that matters is
   the one that should be zero, and it is shown first, with the names when it
   is not. */
async function loadReminderAudit() {
  const card = document.getElementById('reminder-audit-card');
  if (!card) return;
  let audit;
  try { audit = await api('/api/settings/reminders/audit?days=30'); }
  catch (error) { card.innerHTML = `<div class="card-body"><p class="muted small">${escapeHtml(error.message)}</p></div>`; return; }
  const wrong = audit.wrong || [];
  const total = (audit.homework?.sent || 0) + (audit.checkins?.sent || 0);
  const when = (iso) => iso ? fmtDate(iso, { weekday: true, time: true, dateStyle: 'medium' }) : '';
  card.innerHTML = `
    <div class="card-header">
      <div><h2>Who the reminders reached</h2><p>Last ${audit.days} days: ${total} reminder${total === 1 ? '' : 's'} about work, ${audit.homework?.sent || 0} homework and ${audit.checkins?.sent || 0} check-in.</p></div>
      <span class="pill ${wrong.length ? 'warn' : 'ok'}">${wrong.length ? `${wrong.length} went to somebody who had already handed in` : 'None went to anybody who had already handed in'}</span>
    </div>
    <div class="card-body">
      <p class="muted small">A reminder only goes to a student whose work is not in, checked when the list is drawn up and again at the moment of sending. ${audit.doneAfterReminder || 0} of these were followed by the work coming in.</p>
      ${(audit.reverted?.homework || 0) + (audit.reverted?.checkins || 0) ? `<p class="muted small" style="color:var(--error-700)">${audit.reverted.homework} homework and ${audit.reverted.checkins} check-ins are sitting as drafts although they were handed in. That should not happen any more; tell Claude if it does.</p>` : ''}
      ${wrong.length ? `<table class="table"><thead><tr><th>Student</th><th>About</th><th>Reminder sent</th><th>Handed in</th></tr></thead><tbody>
        ${wrong.map((row) => `<tr><td>${escapeHtml(row.name)}<br><span class="muted small">${escapeHtml(row.email)}</span></td><td>${escapeHtml(row.what)}</td><td>${escapeHtml(when(row.sentAt))}</td><td>${escapeHtml(when(row.submittedAt))}</td></tr>`).join('')}
      </tbody></table>` : ''}
    </div>`;
}

async function loadEmailPause() {
  const card = document.getElementById('email-pause-card');
  if (!card) return;
  let state_;
  try { state_ = await api('/api/settings/email/pause'); }
  catch (error) { card.innerHTML = `<div class="card-body"><p class="muted small">${escapeHtml(error.message)}</p></div>`; return; }

  const day = state_.lastDay || {};
  const went = (day.sent || 0) + (day.simulated || 0);
  const held = day.suppressed || 0;
  const failed = day.failed || 0;

  /* Named in the words somebody would use about them, because "notice" and
     "announcement" are the code's categories rather than anybody's idea of what
     an email is. */
  const KINDS = {
    transactional: 'Logins, invitations and nudges',
    deadline: 'Homework and check-in reminders',
    announcement: 'Posts you put out',
    notice: 'Board activity: replies and student posts',
  };
  const week = (state_.byKind || []).reduce((total, row) => total + row.count, 0);

  card.innerHTML = `
    <div class="card-header">
      <div><h2>Sending</h2><p>${went} email${went === 1 ? '' : 's'} in the last 24 hours${held ? `, ${held} held back` : ''}${failed ? `, ${failed} failed` : ''}. Limit is ${state_.dailyCap} a day.</p></div>
      ${state_.paused
        ? '<button class="btn small" id="resume-email">Resume sending</button>'
        : '<button class="btn small" id="pause-email">Hold sending for 24 hours</button>'}
    </div>
    <div class="card-body">
      ${week ? `<div class="section-title">What went out this week (${week})</div>
        <div class="send-kinds">${(state_.byKind || []).map((row) => `
          <div class="send-kind">
            <strong>${row.count}</strong>
            <span>${escapeHtml(KINDS[row.priority] || row.priority)}</span>
            <i style="width:${Math.round((row.count / week) * 100)}%"></i>
          </div>`).join('')}</div>` : '<p class="muted small">Nothing sent in the last seven days.</p>'}
      ${(state_.byDay || []).length ? `<div class="section-title">By day</div>
        <table class="data-table compact"><thead><tr><th>Day</th><th>Sent</th><th>Held</th></tr></thead><tbody>
        ${state_.byDay.map((row) => `<tr><td>${escapeHtml(row.day)}</td><td>${row.sent}</td><td>${row.held || ''}</td></tr>`).join('')}
        </tbody></table>` : ''}
    </div>
    ${state_.paused ? `<div class="card-body"><div class="notice warning">
      <strong>Sending is on hold until ${escapeHtml(fmtDate(state_.until, { time: true, weekday: true, dateStyle: 'medium' }))}.</strong>
      <span>Board notices and reminders are being held. Password resets and invitations still go out, because somebody is waiting on those.${state_.reason ? ` Reason given: ${escapeHtml(state_.reason)}.` : ''}</span>
    </div></div>` : ''}`;

  const set = async (hours, reason) => {
    try {
      await api('/api/settings/email/pause', { method: 'PUT', body: { hours, reason } });
      await loadEmailPause();
      showToast(hours ? 'Sending held' : 'Sending resumed');
    } catch (error) { showToast(error.message, 'error'); }
  };
  document.getElementById('pause-email')?.addEventListener('click', () => set(24, 'held by hand'));
  document.getElementById('resume-email')?.addEventListener('click', () => set(0, ''));
}

function remindersView() {
  const reminders = state.settings.reminders || {};
  const nudge = state.settings.nudge || {};
  const email = state.settings.email || {};
  const template = (key, title, timing) => {
    const value = reminders[key] || {};
    return `<div class="template-box"><div class="template-head"><div><strong>${title}</strong><div class="muted small">${timing}</div></div><label class="toggle-row"><span class="toggle"><input type="checkbox" data-reminder-enabled="${key}" ${value.enabled !== false ? 'checked' : ''}><span></span></span>Enabled</label></div>
      <div class="form-field"><label>Subject</label><input data-reminder-subject="${key}" value="${escapeHtml(value.subject || '')}"></div>
      <div class="form-field"><label>Email body</label><textarea data-reminder-body="${key}">${escapeHtml(value.body || '')}</textarea></div></div>`;
  };
  return `${pageHeader('Automation', 'Email reminders', 'Configure the delivery provider, templates and automatic deadline sequence.', `<button class="btn" id="send-checkin-now">Send the check-in reminder now</button><button class="btn" id="run-reminders">Run reminder check</button><button class="btn primary" id="save-reminders">Save settings</button>`)}
    <section class="card" id="email-pause-card"><div class="card-body"><p class="muted small">Checking what has been sent…</p></div></section>
    <section class="card" id="reminder-audit-card"><div class="card-body"><p class="muted small">Checking who the reminders reached…</p></div></section>
    <div class="settings-grid"><div class="settings-stack">
      <section class="card"><div class="card-header"><div><h2>Delivery settings</h2><p>Use a GoHighLevel webhook, SMTP or console mode.</p></div></div><div class="card-body">
        <div class="setting-row"><div class="setting-copy"><strong>Provider</strong><span>Console mode logs email locally without sending.</span></div><div><select id="email-provider"><option value="console" ${email.provider === 'console' ? 'selected' : ''}>Console / test</option><option value="ghl_webhook" ${email.provider === 'ghl_webhook' ? 'selected' : ''}>GoHighLevel webhook</option><option value="smtp" ${email.provider === 'smtp' ? 'selected' : ''}>SMTP</option></select></div></div>
        <div class="setting-row"><div class="setting-copy"><strong>Sender</strong><span>Name, email and reply-to address.</span></div><div><div class="form-field"><input id="email-from-name" value="${escapeHtml(email.fromName || 'Gaeilgeoir Guides')}" placeholder="Sender name"></div><div class="form-field"><input id="email-from-address" type="email" value="${escapeHtml(email.fromAddress || '')}" placeholder="Sender email"></div><div class="form-field"><input id="email-reply-to" type="email" value="${escapeHtml(email.replyTo || '')}" placeholder="Reply-to"></div></div></div>
        <div class="setting-row"><div class="setting-copy"><strong>GoHighLevel webhook</strong><span>Receives the complete email payload.</span></div><div><input id="email-webhook" type="url" value="${escapeHtml(email.webhookUrl || '')}" placeholder="https://..."></div></div>
        <div class="setting-row"><div class="setting-copy"><strong>SMTP</strong><span>Optional direct email delivery. Port 465 normally needs implicit TLS; 587 does not.</span></div><div><div class="form-field"><input id="smtp-host" value="${escapeHtml(email.smtpHost || '')}" placeholder="SMTP host"></div><div class="form-field"><input id="smtp-port" type="number" min="1" max="65535" value="${escapeHtml(String(email.smtpPort || 587))}" placeholder="Port"></div><div class="form-field"><input id="smtp-user" value="${escapeHtml(email.smtpUser || '')}" placeholder="SMTP user"></div><div class="form-field"><input id="smtp-password" type="password" placeholder="Leave blank to keep current password"></div><label class="toggle-row"><span class="toggle"><input id="smtp-secure" type="checkbox" ${email.smtpSecure ? 'checked' : ''}><span></span></span>Use implicit TLS</label></div></div>
      </div><div class="card-footer"><button class="btn" id="test-email">Send test email</button><button class="btn primary" id="save-email">Save email settings</button></div></section>
      <section class="card"><div class="card-header"><div><h2>One-off reminders</h2><p>The wording you start from when you chase a single student from the tracker. Every send is editable first.</p></div></div><div class="card-body">
        <div class="form-field"><label>Missed check-in, subject</label><input id="nudge-checkin-subject" value="${escapeHtml(nudge.checkinSubject || '')}"></div>
        <div class="form-field"><label>Missed check-in, message</label><textarea id="nudge-checkin-body" class="tall">${escapeHtml(nudge.checkinBody || '')}</textarea></div>
        <div class="form-field"><label>Missed homework, subject</label><input id="nudge-homework-subject" value="${escapeHtml(nudge.homeworkSubject || '')}"></div>
        <div class="form-field"><label>Missed homework, message</label><textarea id="nudge-homework-body" class="tall">${escapeHtml(nudge.homeworkBody || '')}</textarea></div>
        <div class="muted small">Available here: <span class="resource-chip">{{first_name}}</span><span class="resource-chip">{{item_title}}</span><span class="resource-chip">{{deadline}}</span><span class="resource-chip">{{link}}</span></div>
      </div><div class="card-footer"><button class="btn primary" id="save-nudge">Save reminder wording</button></div></section>

      <section class="card"><div class="card-header"><div><h2>Automatic deadline sequence</h2><p>Only students who have not submitted receive these.</p></div><label class="toggle-row"><span class="toggle"><input id="reminders-enabled" type="checkbox" ${reminders.enabled !== false ? 'checked' : ''}><span></span></span>Enabled</label></div><div class="card-body">
        ${template('tomorrow', 'Due tomorrow', '24 hours before deadline')}${template('twoHours', 'Due in 2 hours', '2 hours before deadline')}${template('thirtyMinutes', 'Due in 30 minutes', '30 minutes before deadline')}
      </div></section>
    </div><aside class="settings-stack"><section class="card"><div class="card-header"><div><h3>Available variables</h3><p>Use these in subject lines and email bodies.</p></div></div><div class="card-body"><span class="resource-chip">{{first_name}}</span><span class="resource-chip">{{assignment_title}}</span><span class="resource-chip">{{deadline_time}}</span><span class="resource-chip">{{assignment_link}}</span></div></section></aside></div>`;
}

/* Dictation settings mirror the VoiceKey app: which models to use, which language
   to pin, and the personal dictionary that biases both the speech model and the
   cleanup pass toward the terms this course actually uses. */
/* The speech keys behind practice lessons: the mic and the standard voice
   (Azure), and the three dialect voices (abair.ie). Pasted here, encrypted on
   the server, shown only as set or not set. */
function speechSettingsCard() {
  const speech = state.settings.speech || {};
  return `<section class="card" id="speech-card"><div class="card-header"><div><h2>Speech and voices</h2><p>For practice lessons: the mic that hears a student, and the voices that say each phrase. Keys are encrypted server-side and never returned to the browser.</p></div>
      <button class="btn small" id="test-speech">Test speech</button></div><div class="card-body">
    <div class="connection"><span class="connection-dot ${speech.azureConfigured ? 'ok' : ''}"></span><div><strong>${speech.azureConfigured ? 'Azure Speech connected' : 'Azure Speech not set'}</strong><span>The mic, and the standardised voice. Region ${escapeHtml(speech.azureRegion || 'southeastasia')}.</span></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Azure Speech key</strong><span>From the Azure portal, Keys and Endpoint. Leave blank to keep the existing key.</span></div><div><input id="azure-key" type="password" autocomplete="off" placeholder="Paste the key"></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Azure region</strong><span>The resource's location, for example southeastasia or westeurope.</span></div><div><input id="azure-region" value="${escapeHtml(speech.azureRegion || 'southeastasia')}"></div></div>
    <div class="connection" style="margin-top:14px"><span class="connection-dot ${speech.abairConfigured ? 'ok' : ''}"></span><div><strong>${speech.abairConfigured ? 'abair.ie connected' : 'abair.ie not set'}</strong><span>The Connemara, Donegal and Kerry voices. Without it every voice is the standardised one.</span></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>abair.ie API key</strong><span>Leave blank to keep the existing key.</span></div><div><input id="abair-key" type="password" autocomplete="off" placeholder="Paste the key"></div></div>
    <p class="muted small" id="speech-test-result"></p>
  </div></section>`;
}

/* The Zoom Meeting SDK app behind the live room, and the switch that shows
   the room to students and the console to teachers. The secret is encrypted
   on the server and shown only as set or not set. */
function zoomSettingsCard() {
  const zoomCfg = state.settings.zoom || {};
  return `<section class="card" id="zoom-card"><div class="card-header"><div><h2>Live classroom (Zoom)</h2><p>The Meeting SDK app that lets a class play inside the portal. From marketplace.zoom.us: a "Meeting SDK" app, its Client ID and Client Secret. The secret is encrypted server-side and never returned to the browser.</p></div></div><div class="card-body">
    <div class="connection"><span class="connection-dot ${zoomCfg.configured ? 'ok' : ''}"></span><div><strong>${zoomCfg.configured ? 'Zoom connected' : 'Zoom not set'}</strong><span>${zoomCfg.enabled ? 'The live room is switched on.' : 'The live room is switched off: students see no Live class tab and the console is hidden.'}</span></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Client ID</strong><span>Public: it goes into every join signature.</span></div><div><input id="zoom-client-id" autocomplete="off" value="${escapeHtml(zoomCfg.clientId || '')}" placeholder="Paste the Client ID"></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Client Secret</strong><span>Leave blank to keep the existing secret.</span></div><div><input id="zoom-client-secret" type="password" autocomplete="off" placeholder="${zoomCfg.secretConfigured ? 'Set. Paste to replace.' : 'Paste the Client Secret'}"></div></div>
    <label class="check-row"><input type="checkbox" id="zoom-enabled" ${zoomCfg.enabled ? 'checked' : ''}> Show the live room: a Live class tab for students, the console for teachers</label>
    <div class="connection" style="margin-top:14px"><span class="connection-dot ${zoomCfg.apiConfigured ? 'ok' : ''}"></span><div><strong>${zoomCfg.apiConfigured ? 'Zoom account connected' : 'Zoom account not connected'}</strong><span>Lets Go live start the meeting for you. It is the same Server-to-Server app the recordings import uses (ZOOM_ACCOUNT_ID and its keys on the server), and it needs the meeting:write:admin scope.</span></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Host</strong><span>The Zoom user the meeting is created under. Leave blank for the account owner.</span></div><div><input id="zoom-host-email" type="email" autocomplete="off" value="${escapeHtml(zoomCfg.hostEmail || '')}" placeholder="you@gaeilgeoirguides.com"></div></div>
    <p class="muted small">Without the account connected, Go live still works: paste the Zoom link you are hosting into the console instead.</p>
    <div style="margin-top:10px"><button class="btn small" id="test-zoom">Test Zoom</button></div>
    <p class="muted small" id="zoom-test-result"></p>
  </div></section>`;
}

/* Bunny Stream: where videos uploaded to the board go, and where the Zoom
   import moves recordings once it is set. Three values from the Bunny
   dashboard; the two keys are encrypted on the server and shown only as set. */
function bunnyCard() {
  const b = state.settings.bunny || {};
  return `<section class="card" id="bunny-card"><div class="card-header"><div><h2>Bunny Stream (videos)</h2><p>Videos you upload to a post go to this library and play inside the post. Playback links are signed for each reader, so a link copied out of the portal stops working.</p></div></div><div class="card-body">
    <div class="connection"><span class="connection-dot ${b.configured ? 'ok' : ''}"></span><div><strong>${b.configured ? 'Bunny Stream connected' : 'Bunny Stream not set'}</strong><span>${b.configured ? (b.tokenKeyConfigured ? 'Videos upload and play with signed links.' : 'Videos upload and play. Add the token authentication key to make links private.') : 'In bunny.net: Stream, your video library, then API. Paste the three values below.'}</span></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Video Library ID</strong><span>A number, on the library\u2019s API page.</span></div><div><input id="bunny-library-id" autocomplete="off" inputmode="numeric" value="${escapeHtml(b.libraryId || '')}"></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>API Key</strong><span>${b.apiKeyConfigured ? 'Set. Leave blank to keep it.' : 'The library\u2019s API key, on the same page. Not your account key.'}</span></div><div><input id="bunny-api-key" type="password" autocomplete="new-password" placeholder="${b.apiKeyConfigured ? 'unchanged' : ''}"></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Token authentication key</strong><span>${b.tokenKeyConfigured ? 'Set. Leave blank to keep it.' : 'Under the library\u2019s Security tab: switch on Embed view token authentication, then paste its key.'}</span></div><div><input id="bunny-token-key" type="password" autocomplete="new-password" placeholder="${b.tokenKeyConfigured ? 'unchanged' : ''}"></div></div>
    <div style="margin-top:10px"><button class="btn small" id="test-bunny">Test the library</button></div>
    <p class="muted small" id="bunny-test-result"></p>
  </div></section>`;
}

/* The Zoom account: the Server-to-Server app that lists recordings and reads
   attendance. Four values from marketplace.zoom.us; the two secrets are
   encrypted on the server and shown only as set or not set. */
function zoomAccountCard() {
  const z = state.settings.zoomApi || {};
  const hook = `${location.origin}/api/zoom/webhook`;
  return `<section class="card" id="zoom-account-card"><div class="card-header"><div><h2>Zoom account (recordings and attendance)</h2><p>A "Server-to-Server OAuth" app from marketplace.zoom.us, on the account that hosts the classes. With it, each class's recording lands in its course by itself and attendance is read from Zoom after every class.</p></div></div><div class="card-body">
    <div class="connection"><span class="connection-dot ${z.configured ? 'ok' : ''}"></span><div><strong>${z.configured ? 'Zoom account connected' : 'Zoom account not set'}</strong><span>${z.configured ? 'Recordings and attendance can be read.' : 'Paste the Account ID, Client ID and Client Secret from the app\u2019s App Credentials page.'}</span></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Account ID</strong><span>From the app\u2019s App Credentials page.</span></div><div><input id="zoomapi-account-id" autocomplete="off" value="${escapeHtml(z.accountId || '')}"></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Client ID</strong></div><div><input id="zoomapi-client-id" autocomplete="off" value="${escapeHtml(z.clientId || '')}"></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Client Secret</strong><span>${z.secretConfigured ? 'Set. Leave blank to keep it.' : 'Not set.'}</span></div><div><input id="zoomapi-client-secret" type="password" autocomplete="new-password" placeholder="${z.secretConfigured ? 'unchanged' : ''}"></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Webhook secret token</strong><span>${z.webhookConfigured ? 'Set. Leave blank to keep it.' : 'Optional: lets Zoom tell the portal the moment a recording is ready or a class ends.'}</span></div><div><input id="zoomapi-webhook-secret" type="password" autocomplete="new-password" placeholder="${z.webhookConfigured ? 'unchanged' : ''}"></div></div>
    <div class="notice stack-top"><strong>Scopes the app needs</strong><span>Under Scopes in the Marketplace app: <code>cloud_recording:read:list_user_recordings:admin</code>, <code>cloud_recording:read:recording:admin</code>, <code>webinar:read:list_past_instances:admin</code>, <code>meeting:read:list_past_instances:admin</code>, <code>meeting:read:past_meeting:admin</code>, <code>report:read:list_webinar_participants:admin</code>, <code>report:read:list_meeting_participants:admin</code> and <code>user:read:user:admin</code>. The app is never given permission to delete anything.</span></div>
    <div class="notice stack-top"><strong>Webhook</strong><span>Under Feature, Event Subscriptions: endpoint <code>${escapeHtml(hook)}</code>, events <code>recording.completed</code>, <code>webinar.ended</code> and <code>meeting.ended</code>. Paste its Secret Token above. Without it, an hourly sweep does the same work an hour later.</span></div>
    <div style="margin-top:10px"><button class="btn small" id="test-zoomapi">Test the account</button></div>
    <p class="muted small" id="zoomapi-test-result"></p>
  </div></section>`;
}

function dictationSettingsCard() {
  const dictation = state.settings.dictation || {};
  const voicePrompts = state.settings.voicePrompts || {};
  const dictionary = Array.isArray(dictation.dictionary) ? dictation.dictionary : [];
  return `<section class="card"><div class="card-header"><div><h2>Dictation and voice notes</h2><p>Speech is transcribed, then cleaned into the words you would have typed. Same pipeline as VoiceKey.</p></div></div><div class="card-body">
    <div class="setting-row"><div class="setting-copy"><strong>Speech model</strong><span>Used to turn your recording into a transcript.</span></div><div><input id="dictation-transcribe-model" value="${escapeHtml(dictation.transcribeModel || 'gpt-4o-transcribe')}"></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Cleanup model</strong><span>Turns the raw transcript into finished text.</span></div><div><input id="dictation-cleanup-model" value="${escapeHtml(dictation.cleanupModel || 'gpt-4.1-mini')}"></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Language</strong><span>Auto handles English with Irish words mixed in, which is what most feedback looks like.</span></div><div><select id="dictation-language">
      <option value="auto" ${(dictation.language || 'auto') === 'auto' ? 'selected' : ''}>Auto detect</option>
      <option value="en" ${dictation.language === 'en' ? 'selected' : ''}>English</option>
      <option value="ga" ${dictation.language === 'ga' ? 'selected' : ''}>Irish</option>
    </select></div></div>
    <div class="setting-row"><div class="setting-copy"><strong>Personal dictionary</strong><span>Names and terms speech recognition tends to mishear. One per line.</span></div><div><textarea id="dictation-dictionary" class="tall">${escapeHtml(dictionary.join('\n'))}</textarea></div></div>
    <div class="form-field"><label>Cleanup instructions</label><textarea id="voice-cleanup-prompt" class="tall">${escapeHtml(voicePrompts.cleanupPrompt || '')}</textarea><div class="muted small">Used for check-in replies, general feedback and student notes.</div></div>
    <div class="form-field"><label>Light cleanup, for Irish corrections</label><textarea id="voice-light-prompt">${escapeHtml(voicePrompts.lightPrompt || '')}</textarea><div class="muted small">Punctuation only. This must never rewrite the Irish being taught.</div></div>
  </div></section>`;
}

/* One switch on the What Claude drafts card. Unset (an older server) reads as
   on, the way everything was before the switches existed. */
function draftingSwitchRow(id, on, title, hint) {
  return `<div class="setting-row"><div class="setting-copy"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(hint)}</span></div>
    <div><label class="toggle-row"><span class="toggle"><input id="${id}" type="checkbox" ${on !== false ? 'checked' : ''}><span></span></span>${on !== false ? 'On' : 'Off'}</label></div></div>`;
}

function aiSettingsView() {
  const prompts = state.settings.prompts || {};
  const drafting = state.settings.drafting || {};
  const anthropic = state.settings.anthropic || {};
  const openai = state.settings.openai || {};
  return `${pageHeader('Feedback drafting', 'Claude keys and correction prompts', 'AI drafting starts only after a student submits actual work.', `<button class="btn" id="test-anthropic">Test connection</button><button class="btn primary" id="save-ai">Save configuration</button>`)}
    <div class="settings-grid"><div class="settings-stack">
      <section class="card"><div class="card-header"><div><h2>Claude connection</h2><p>Writes the check-in, homework and board drafts. The API key is encrypted server-side and never returned to the browser.</p></div></div><div class="card-body">
        <div class="connection"><span class="connection-dot ${anthropic.configured ? 'ok' : ''}"></span><div><strong>${anthropic.configured ? 'Connected' : 'Not configured'}</strong><span>${anthropic.configured ? `Using ${escapeHtml(anthropic.model)}` : 'Add a server-side API key.'}</span></div></div>
        <div class="setting-row"><div class="setting-copy"><strong>API key</strong><span>Leave blank to keep the existing key.</span></div><div><input id="anthropic-key" type="password" placeholder="sk-ant-..."></div></div>
        <div class="setting-row"><div class="setting-copy"><strong>Model</strong><span>Used for check-in, homework and board drafts.</span></div><div><input id="anthropic-model" value="${escapeHtml(anthropic.model || 'claude-opus-5')}"></div></div>
      </div></section>
      <section class="card"><div class="card-header"><div><h2>What Claude drafts</h2><p>Each switch is a separate bill. Anything off is left for you to write.</p></div></div><div class="card-body">
        ${draftingSwitchRow('drafting-corrections', drafting.corrections, 'Irish corrections on homework', 'The slow part to do by hand. Drafted on every homework submission.')}
        ${draftingSwitchRow('drafting-general', drafting.generalFeedback, 'General feedback on homework', 'The note under the corrections. Off, and the box is empty for you to fill.')}
        ${draftingSwitchRow('drafting-checkins', drafting.checkins, 'Weekly check-in replies', 'Off, and a submitted check-in reads "No draft" until you reply.')}
        ${draftingSwitchRow('drafting-board', drafting.board, 'Suggested replies on the class board', 'Off, and no draft is offered when you open a post.')}
        <p class="muted small">Listening comprehensions are still marked and the Test connection button still works whatever is switched off here.</p>
      </div></section>
      <section class="card"><div class="card-header"><div><h2>Your voice</h2><p>Built into the app, not editable here.</p></div></div><div class="card-body">
        <p class="muted small">The check-in and board drafts are written to a voice measured from 362 replies you sent students on WhatsApp between January and August 2026: how you open, that you never sign off, the length you actually write, no em dashes, and the advice you give over and over. It is held in the code so an edit here cannot undo it.</p>
        <div class="form-field"><label>Notes for this term, weekly check-in</label>
          <textarea id="checkin-notes" placeholder="Optional. Anything true this term, for example how far out the next oral is.">${escapeHtml(prompts.checkinNotes || '')}</textarea>
          <p class="muted small">Added after your voice, not instead of it. Leave empty if there is nothing.</p>
        </div>
        <div class="form-field"><label>Notes for this term, community board</label>
          <textarea id="community-notes" placeholder="Optional.">${escapeHtml(prompts.communityNotes || '')}</textarea>
          <p class="muted small">The draft offered above the reply box when you open a post on the board. It is a starting point you edit, nothing is ever sent without you pressing Comment, and students never see the draft or know one existed.</p>
        </div>
      </div></section>
      <section class="card"><div class="card-header"><div><h2>Homework prompts</h2><p>Corrections are a marking standard, so they stay editable here.</p></div></div><div class="card-body">
        <div class="form-field"><label>Irish corrections, An Caighdeán Oifigiúil</label><textarea id="correction-prompt" class="tall">${escapeHtml(prompts.correctionPrompt || '')}</textarea></div>
        <div class="form-field"><label>General teacher feedback</label><textarea id="general-prompt">${escapeHtml(prompts.generalFeedbackPrompt || '')}</textarea></div>
      </div></section>
      <section class="card"><div class="card-header"><div><h2>OpenAI connection</h2><p>Dictation and transcription only. Claude has no equivalent, so this key stays.</p></div></div><div class="card-body">
        <div class="connection"><span class="connection-dot ${openai.configured ? 'ok' : ''}"></span><div><strong>${openai.configured ? 'Connected' : 'Not configured'}</strong><span>${openai.configured ? `Using ${escapeHtml(openai.model)}` : 'Add a server-side API key.'}</span></div></div>
        <div class="setting-row"><div class="setting-copy"><strong>API key</strong><span>Leave blank to keep the existing key.</span></div><div><input id="openai-key" type="password" placeholder="sk-..."></div></div>
        <div class="setting-row"><div class="setting-copy"><strong>Model</strong><span>Used to tidy up dictated voice notes.</span></div><div><input id="openai-model" value="${escapeHtml(openai.model || 'gpt-5.6')}"></div></div>
      </div></section>
      ${dictationSettingsCard()}
      ${speechSettingsCard()}
      ${zoomSettingsCard()}
      ${zoomAccountCard()}
      ${bunnyCard()}
    </div><aside class="settings-stack"><section class="card"><div class="card-header"><div><h3>Draft lifecycle</h3><p>Clear states on the teacher side.</p></div></div><div class="card-body">
      <div class="connection"><span class="connection-dot ok"></span><div><strong>Submission-triggered only</strong><span>No reply is drafted for missing work.</span></div></div>
      <div class="mini-stats"><span class="mini-stat">AI drafted</span><span class="mini-stat">Teacher edited</span><span class="mini-stat">Returned</span></div>
      <p class="muted small"><span class="kbd">←</span> <span class="kbd">→</span> moves through submissions. <span class="kbd">Enter</span> submits feedback. <span class="kbd">Shift</span> + <span class="kbd">Enter</span> adds a line.</p>
    </div></section></aside></div>`;
}

/* Admin bindings and modals */
function bindAdminView() {
  for (const id of ['drafting-corrections', 'drafting-general', 'drafting-checkins', 'drafting-board']) {
    const box = document.getElementById(id);
    box?.addEventListener('change', () => { box.closest('.toggle-row').lastChild.textContent = box.checked ? 'On' : 'Off'; });
  }
  document.getElementById('open-attendance')?.addEventListener('click', () => { state.view = 'attendance'; renderAdmin(); });
  document.getElementById('review-all')?.addEventListener('click', reviewAllUnmarked);
  document.getElementById('new-assignment')?.addEventListener('click', () => openAssignmentModal(null, state.activeClassId));
  document.getElementById('import-assignments')?.addEventListener('click', openAssignmentImport);
  document.getElementById('create-assignment')?.addEventListener('click', () => openAssignmentModal());
  document.getElementById('tracker-search')?.addEventListener('input', filterTracker);
  document.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => {
    document.querySelectorAll('[data-filter]').forEach((item) => item.classList.remove('active'));
    button.classList.add('active'); state.filter = button.dataset.filter; filterTracker();
  }));
  document.getElementById('jump-latest')?.addEventListener('click', () => { const scroll = document.getElementById('tracker-scroll'); scroll.scrollTo({ left: scroll.scrollWidth, behavior: 'smooth' }); });
  document.getElementById('engagement-item')?.addEventListener('change', (event) => {
    state.engagementItem = event.target.value;
    // Only the one card changes, so redraw it rather than the whole tracker.
    const card = document.querySelector('.card.engagement');
    if (!card) return renderAdmin();
    card.outerHTML = engagementPanel();
    bindAdminView();
  });
  document.querySelectorAll('[data-review-type]').forEach((button) => button.addEventListener('click', () => openReview(button.dataset)));
  document.querySelectorAll('[data-open-student]').forEach((button) => button.addEventListener('click', () => openStudentProfile(button.dataset.openStudent)));
  document.querySelectorAll('[data-people-tab]').forEach((button) => button.addEventListener('click', () => {
    document.querySelectorAll('[data-people-tab]').forEach((item) => item.classList.remove('active')); button.classList.add('active');
    document.getElementById('classes-tab').classList.toggle('hidden', button.dataset.peopleTab !== 'classes');
    document.getElementById('students-tab').classList.toggle('hidden', button.dataset.peopleTab !== 'students');
  }));
  document.getElementById('add-class')?.addEventListener('click', openClassModal);
  document.getElementById('add-admin')?.addEventListener('click', openAdminModal);
  document.querySelectorAll('[data-admin-super]').forEach((button) => button.addEventListener('click', async () => {
    try {
      await api(`/api/admin/admins/${button.dataset.adminSuper}`, { method: 'PATCH', body: { superAdmin: button.dataset.on !== 'true' } });
      await renderAdmin();
    } catch (error) { showToast(error.message, 'error'); }
  }));
  document.querySelectorAll('[data-admin-active]').forEach((button) => button.addEventListener('click', async () => {
    const suspending = button.dataset.on === 'true';
    if (suspending && !await askConfirm({
      title: 'Suspend this administrator?',
      message: 'They are signed out everywhere immediately and cannot sign back in. Their work on the portal stays where it is.',
      confirmLabel: 'Suspend', danger: true,
    })) return;
    try {
      await api(`/api/admin/admins/${button.dataset.adminActive}`, { method: 'PATCH', body: { active: !suspending } });
      await renderAdmin();
    } catch (error) { showToast(error.message, 'error'); }
  }));
  document.getElementById('add-student')?.addEventListener('click', openStudentModal);
  document.getElementById('import-students')?.addEventListener('click', openStudentImportModal);
  /* Straight to the file. The browser downloads it because the route says
     attachment, and the session cookie goes with the navigation, so there is no
     need to fetch it and rebuild a file out of the bytes. */
  document.getElementById('import-phones')?.addEventListener('click', openPhoneImport);
  document.getElementById('export-addresses')?.addEventListener('click', () => {
    window.location.href = '/api/admin/students/addresses.csv';
  });
  document.querySelectorAll('[data-open-class]').forEach((button) => button.addEventListener('click', () => { state.activeClassId = button.dataset.openClass; state.view = 'tracker'; renderAdmin(); }));
  document.querySelectorAll('[data-delete-class]').forEach((button) => button.addEventListener('click', () => confirmDeleteClass(button.dataset.deleteClass)));
  document.querySelectorAll('[data-class-link]').forEach((button) => button.addEventListener('click', () => openClassSetupModal(button.dataset.classLink)));
  document.getElementById('community-class')?.addEventListener('change', (event) => {
    state.communityClassId = event.target.value;
    // A category belongs to one class, so carrying the filter across would filter
    // by something the new class has never heard of.
    state.boardCategoryId = null;
    renderAdmin();
  });
  bindFeed();
  document.querySelectorAll('[data-student-class]').forEach((select) => select.addEventListener('change', async () => {
    const id = select.dataset.studentClass;
    try {
      /* "Not in a class" is a move to nowhere, which is a different request:
         the update route takes a class to move to and would reject an empty
         one. */
      if (!select.value) {
        const result = await api(`/api/admin/students/${id}/remove-from-class`, { method: 'POST', body: {} });
        showToast(result.message || 'Taken off the class');
      } else {
        await api(`/api/admin/students/${id}`, { method: 'PATCH', body: { classId: select.value } });
        showToast('Student moved');
      }
      await loadAdmin();
    } catch (error) { showToast(error.message, 'error'); await loadAdmin(); }
  }));
  document.querySelectorAll('[data-resend]').forEach((button) => button.addEventListener('click', () => studentAccessAction(button.dataset.resend, 'resend-invite')));
  document.querySelectorAll('[data-reset-student]').forEach((button) => button.addEventListener('click', () => studentAccessAction(button.dataset.resetStudent, 'reset-password')));
  document.querySelectorAll('[data-remove-student]').forEach((button) => button.addEventListener('click', () => confirmRemoveStudent(button.dataset.removeStudent)));
  document.querySelectorAll('[data-edit-assignment]').forEach((button) => button.addEventListener('click', () => openAssignmentModal(state.assignments.find((item) => item.id === button.dataset.editAssignment))));
  bindAssignmentDrag();
  document.querySelectorAll('[data-class-sitting]').forEach((button) => button.addEventListener('click',
    () => openAdminClassInfo(button.dataset.classId, button.dataset.classSitting)));
  /* A check-in on the calendar goes to the screen where its dates are set,
     which is the only thing anybody wants to do with one from here. */
  document.querySelectorAll('[data-week-checkin]').forEach((button) => button.addEventListener('click', () => {
    const week = (state.teachingWeeks || []).find((row) => row.id === button.dataset.weekCheckin);
    state.checkinClassId = week?.class_id || state.checkinClassId;
    state.view = 'checkins';
    renderAdmin();
  }));
  /* A mock oral day opens on its own screen: who is booked, with which examiner. */
  document.querySelectorAll('[data-mock-oral-day]').forEach((button) => button.addEventListener('click', () => {
    state.mockOralDayId = button.dataset.mockOralDay;
    state.view = 'mockorals';
    // The chip can be at the foot of the month; the day starts at its top.
    renderAdmin().then(() => window.scrollTo(0, 0));
  }));
  document.querySelectorAll('[data-reopen-assignment]').forEach((button) => button.addEventListener('click', () => openReopenModal(button.dataset.reopenAssignment)));
  bindAssignmentCalendar();
  bindAttendance();
  bindCheckins();
  bindReminderSettings();
  bindAISettings();
}

function filterTracker() {
  state.trackerSearch = document.getElementById('tracker-search')?.value || '';
  const query = state.trackerSearch.toLowerCase().trim();
  let visible = 0;
  document.querySelectorAll('#tracker-body tr').forEach((row) => {
    const matchesSearch = row.dataset.name.includes(query);
    const matchesFilter = state.filter === 'all' || (state.filter === 'attention' && row.dataset.attention === 'true') || (state.filter === 'missing' && row.dataset.missing === 'true');
    const show = matchesSearch && matchesFilter;
    row.classList.toggle('hidden', !show);
    if (show) visible += 1;
  });
  const note = document.getElementById('tracker-empty-note');
  if (note) {
    note.textContent = visible ? '' : 'No students match this view.';
    note.classList.toggle('hidden', Boolean(visible));
  }
}

async function studentAccessAction(id, action) {
  const ok = await askConfirm(action === 'reset-password'
    ? { title: 'Reset this password?', message: 'A new temporary password is generated and emailed to the student. Their current password stops working and they are signed out everywhere.', confirmLabel: 'Reset and email' }
    : { title: 'Resend the invitation?', message: 'A fresh temporary password is generated and emailed. Their current password stops working and they are signed out everywhere.', confirmLabel: 'Resend invitation' });
  if (!ok) return;
  try { const data = await api(`/api/admin/students/${id}/${action}`, { method: 'POST' }); showToast(data.message || 'Email sent'); }
  catch (error) { showToast(error.message, 'error'); }
}

function openClassModal() {
  modal({
    title: 'Add class', subtitle: 'Creates a separate weekly tracker and assignment stream.',
    body: `<form id="class-form"><div class="form-field"><label>Programme name</label><input name="programmeName" value="Irish for Primary Teaching" required></div><div class="form-field"><label>Day</label><select name="dayOfWeek">${DAY_NAMES.slice(1).map((day, index) => `<option value="${index + 1}">${day}</option>`).join('')}</select></div><div class="form-field"><label>Start time</label><input name="startTime" type="time" value="19:00" required></div><div class="form-field"><label>Timezone</label><input name="timezone" value="Europe/Dublin" required></div>
      <div class="inline-fields">
        <div class="form-field"><label>First day of the course</label><input type="date" name="startsOn"></div>
        <div class="form-field"><label>Last day</label><input type="date" name="endsOn"></div>
      </div>
      <p class="muted small">Weekly check-ins are only created between these dates.</p>
      <label class="check-row"><input type="checkbox" name="hasCommunity" checked> Give this class a community board</label>
      <p class="muted small">Without one, Community never appears in these students’ menu. It can be turned on later.</p>
      ${state.courses?.length ? `<div class="form-field"><label>Courses</label><div class="class-picker">${state.courses.map((course) => `
        <label class="check-row"><input type="checkbox" name="courseIds" value="${course.id}"> ${escapeHtml(course.title)}</label>`).join('')}</div></div>` : ''}
    </form>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="save-class">Add class</button>`,
    onOpen() {
      document.getElementById('save-class').addEventListener('click', async () => {
        const element = document.getElementById('class-form');
        const form = new FormData(element);
        try {
          const klass = await api('/api/admin/classes', {
            method: 'POST',
            body: {
              programmeName: form.get('programmeName'),
              dayOfWeek: form.get('dayOfWeek'),
              startTime: form.get('startTime'),
              timezone: form.get('timezone'),
              hasCommunity: element.hasCommunity.checked,
              startsOn: String(form.get('startsOn') || '') || null,
              endsOn: String(form.get('endsOn') || '') || null,
              courseIds: form.getAll('courseIds'),
            },
          });
          closeModal(); state.classes.push(klass); state.activeClassId = klass.id; state.view = 'tracker'; await renderAdmin(); showToast('Class created');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

function openStudentModal() {
  modal({
    title: 'Add student', subtitle: 'A strong temporary password will be generated and emailed automatically.',
    body: `<form id="student-form"><div class="form-field"><label>Full name</label><input name="name" required></div><div class="form-field"><label>Email</label><input name="email" type="email" required></div><div class="form-field"><label>Class</label><select name="classId">${state.classes.map((klass) => `<option value="${klass.id}">${escapeHtml(classLabel(klass))}</option>`).join('')}</select></div></form>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="save-student">Create account and send email</button>`,
    onOpen() {
      document.getElementById('save-student').addEventListener('click', async () => {
        const form = Object.fromEntries(new FormData(document.getElementById('student-form')));
        try {
          const result = await api('/api/admin/students', { method: 'POST', body: form });
          closeModal(); await renderAdmin();
          const console_ = state.settings?.email?.provider === 'console' || !state.settings?.email?.provider;
          if (result.emailStatus !== 'sent') showToast('Student created, but the invitation email failed to send. Use Resend invite once email is working.', 'error');
          else if (console_) showToast('Student created. Email is in test mode, so no invitation was actually delivered.', 'error');
          else showToast('Student created and their login emailed');
        }
        catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

function openStudentImportModal() {
  modal({
    title: 'Upload students', subtitle: 'CSV headings: Name, Email and Class. Each new student is emailed a temporary password.',
    body: `<form id="student-import-form">
        <div class="form-field"><label>Default class, optional</label><select name="classId"><option value="">Use the Class column</option>${state.classes.map((klass) => `<option value="${klass.id}">${escapeHtml(classLabel(klass))}</option>`).join('')}</select></div>
        <div class="form-field"><label>Student CSV</label><input name="file" type="file" accept=".csv,text/csv" required>
          <div class="muted small">Columns: <b>Name</b>, <b>Email</b>, and either <b>Class</b> or the default above for anybody new.
            Add a <b>Phone</b> column to put numbers on profiles: a row whose email is already on the portal updates that
            student's phone instead of creating them, so the same sheet can be uploaded again.</div>
        </div>
      </form>
      <p class="muted small" id="import-hint">Nothing is written until you have seen what the file would do.</p>
      <div id="import-results"></div>`,
    footer: `<button class="btn" data-close-modal>Close</button><button class="btn primary" id="run-student-import">Check the file</button>`,
    onOpen() {
      /* Two steps. The first sends the sheet with preview on and draws every
         row with what would happen to it; only the second writes. Seeing
         "82 updated, 5 duplicates, 3 not found" before it is true is the point. */
      const results = document.getElementById('import-results');
      const hint = document.getElementById('import-hint');
      const run = async (preview) => {
        const form = new FormData(document.getElementById('student-import-form'));
        if (!form.get('file')?.size) return showToast('Choose a CSV file first', 'error');
        if (preview) form.append('preview', '1');
        const button = document.getElementById('run-student-import');
        button.disabled = true;
        try {
          const result = await api('/api/admin/students/import', { method: 'POST', body: form });
          const pill = (row) => ({
            created: 'green', updated: 'green', unchanged: 'grey', duplicate: 'orange',
            'not found': 'orange', error: 'red',
          }[row.status] || 'grey');
          const line = (row) => row.error || row.emailStatus || (row.was ? `was ${row.was}` : '');
          const summary = [
            result.updated ? `${result.updated} phone${result.updated === 1 ? '' : 's'} ${preview ? 'to update' : 'updated'}` : '',
            result.created ? `${result.created} ${preview ? 'to create' : 'created'}` : '',
            result.unchanged ? `${result.unchanged} already up to date` : '',
            result.notFound ? `${result.notFound} not found` : '',
            result.duplicates ? `${result.duplicates} duplicate row${result.duplicates === 1 ? '' : 's'}` : '',
            result.errors ? `${result.errors} with problems` : '',
          ].filter(Boolean).join(' · ');
          results.innerHTML = `<div class="${preview ? 'csv-summary' : 'success-banner'}">${escapeHtml(summary || 'Nothing to do.')}</div>
            <div class="table-wrap"><table class="data-table compact"><thead><tr><th>Student</th><th>Email</th><th>Phone</th><th></th><th></th></tr></thead><tbody>${result.results.map((row) => `<tr>
              <td>${escapeHtml(row.name || '')}</td><td>${escapeHtml(row.email)}</td><td>${escapeHtml(row.phone || '')}</td>
              <td><span class="pill ${pill(row)}">${escapeHtml(row.status)}</span></td><td class="muted small">${escapeHtml(line(row))}</td>
            </tr>`).join('')}</tbody></table></div>`;
          const willWrite = result.updated + result.created;
          if (preview) {
            hint.textContent = willWrite
              ? `That is what the file would do. Press Apply to write it.`
              : 'Nothing in this file would change anything.';
            button.textContent = willWrite ? `Apply: ${summary.split(' · ').slice(0, 2).join(', ')}` : 'Check the file';
            button.dataset.mode = willWrite ? 'apply' : 'preview';
          } else {
            hint.textContent = 'Done.';
            button.textContent = 'Check another file';
            button.dataset.mode = 'preview';
            await renderAdmin();
          }
        } catch (error) { showToast(error.message, 'error'); }
        button.disabled = false;
      };
      const button = document.getElementById('run-student-import');
      button.dataset.mode = 'preview';
      button.addEventListener('click', () => run(button.dataset.mode !== 'apply'));
      // A different file means a fresh look, never a stale Apply.
      document.querySelector('#student-import-form [name="file"]').addEventListener('change', () => {
        button.textContent = 'Check the file'; button.dataset.mode = 'preview'; results.innerHTML = '';
        hint.textContent = 'Nothing is written until you have seen what the file would do.';
      });
    },
  });
}

function assignmentForm(assignment, defaultClassId, prefillDeadline = null) {
  const questions = assignment?.questions?.length ? assignment.questions : [{ prompt: '', imageUrl: '', required: true }];
  const resources = assignment?.resources || [];
  return `<form id="assignment-form">
    <div class="form-field"><label>Class</label><select name="classId" ${assignment ? 'disabled' : ''}>${state.classes.map((klass) => `<option value="${klass.id}" ${(assignment?.class_id || defaultClassId) === klass.id ? 'selected' : ''}>${escapeHtml(classLabel(klass))}</option>`).join('')}</select></div>
    <div class="form-field"><label>Title</label><input name="title" value="${escapeHtml(assignment?.title || '')}" required></div>
    <div class="form-field"><label>What kind of assignment</label>
      <div class="kind-choice">
        <label class="kind-card ${assignment?.kind === 'listening' ? '' : 'is-on'}">
          <input type="radio" name="kind" value="written" ${assignment?.kind === 'listening' ? '' : 'checked'}>
          <span class="kind-card-body"><strong>Written</strong><span>Questions they answer in writing.</span></span>
        </label>
        <label class="kind-card ${assignment?.kind === 'listening' ? 'is-on' : ''}">
          <input type="radio" name="kind" value="listening" ${assignment?.kind === 'listening' ? 'checked' : ''}>
          <span class="kind-card-body"><strong>Listening</strong><span>A story they listen to, then questions about it.</span></span>
        </label>
      </div>
    </div>
    <section class="form-block listening-only" ${assignment?.kind === 'listening' ? '' : 'hidden'}>
      <div class="form-block-head"><span class="form-step">1</span><div><strong>The story</strong>
        <span class="muted small">What they will hear. Plain text, written the way it should be read out.</span></div></div>
      <textarea name="listeningText" rows="8" placeholder="Paste the story here.">${escapeHtml(assignment?.listening_text || '')}</textarea>
      <label class="toggle-row"><span class="toggle"><input name="listeningTextShown" type="checkbox" ${assignment?.listening_text_shown ? 'checked' : ''}><span></span></span>
        Show the text straight away, rather than making them listen first</label>
    </section>
    <section class="form-block listening-only" ${assignment?.kind === 'listening' ? '' : 'hidden'}>
      <div class="form-block-head"><span class="form-step">2</span><div><strong>The recording</strong>
        <span class="muted small">What students hear. One is usually all you need.</span></div></div>
      <div id="listening-render" class="listen-render"></div>
    </section>
    <div class="form-field"><label>Instructions page ${formatBar('assignment-instructions')}</label><textarea id="assignment-instructions" name="instructions" rows="6" placeholder="What to do, roughly how long it takes, what to hand in.">${escapeHtml(assignment?.instructions || '')}</textarea><div class="muted small">Students read this as a page of its own, then press Start. Leave it blank and they go straight to the first question.</div></div>
    <div class="form-field"><label>Loom share or embed URL</label><input name="loomUrl" type="url" value="${escapeHtml(assignment?.loom_url || '')}" placeholder="https://www.loom.com/share/..."></div>
    <div class="form-field"><label>Visible from</label><input name="visibleAt" type="datetime-local" value="${toZonedInput(assignment?.visible_at || new Date())}" required><div class="muted small">Times are ${escapeHtml(classTimezone())} (${escapeHtml(timezoneAbbreviation())}).</div></div>
    <div class="form-field"><label>Deadline</label><input name="deadlineAt" type="datetime-local" value="${assignment?.deadline_at ? toZonedInput(assignment.deadline_at) : (prefillDeadline || toZonedInput(new Date(Date.now() + 7 * 86400000)))}" required><div class="muted small">It shows on the tracker in the week of this deadline.</div></div>
    <div class="form-field"><label>When the deadline passes</label>
      <div class="dl-choice">
        <label class="dl-opt"><input type="radio" name="deadlineKind" value="hard" ${assignment?.hard_deadline !== false ? 'checked' : ''}>
          <span><strong>Hard</strong>The assignment closes. Students see that the deadline has passed and the questions are not shown.</span></label>
        <label class="dl-opt"><input type="radio" name="deadlineKind" value="soft" ${assignment?.hard_deadline === false ? 'checked' : ''}>
          <span><strong>Soft</strong>Students can still hand it in, and the submission is marked late.</span></label>
      </div>
    </div>
    <div class="input-row"><label class="toggle-row"><span class="toggle"><input name="remindersEnabled" type="checkbox" ${assignment?.reminders_enabled !== false ? 'checked' : ''}><span></span></span>Email reminders</label></div>
    ${uploadSettingsBlock(assignment)}
    <div class="section-title">Files students can use</div>
    <div class="form-field">
      <input id="assignment-files" type="file" multiple>
      <div class="muted small">Handouts, PDFs, images, anything they need alongside the questions.</div>
      <div class="muted small listening-only" ${assignment?.kind === 'listening' ? '' : 'hidden'}>
        <b>Not the listening recording.</b> That goes under <b>The recordings</b> above, one per dialect, so students can choose which to hear.
      </div>
    </div><div id="resource-list">${resources.map((resource) => `<span class="resource-chip" data-existing-resource='${escapeHtml(JSON.stringify({ fileName: resource.fileName || resource.filename, fileUrl: resource.fileUrl || resource.fileurl, mimeType: resource.mimeType || resource.mimetype || '' }))}'>${escapeHtml(resource.fileName || resource.filename)}</span>`).join('')}</div>
    <div class="section-title">Rolling questions</div><div id="question-list">${questions.map((question, index) => questionBuilder(question, index)).join('')}</div><button class="btn small" type="button" id="add-question">Add question</button>
  </form>`;
}

const FILE_TYPE_CHOICES = [
  { value: 'image', label: 'Photos and images', hint: 'A photo or scan of handwritten work' },
  { value: 'pdf', label: 'PDF', hint: 'Scans and exported documents' },
  { value: 'word', label: 'Word documents', hint: '.docx from Word, Pages or Google Docs' },
  { value: 'text', label: 'Plain text', hint: '.txt files' },
];

/* Whether this assignment takes files at all, and which ones. Anything uploaded
   is read into text on arrival, so a photo of handwriting still goes through the
   Irish corrections the same as typed work. */
function uploadSettingsBlock(assignment) {
  const allowed = assignment?.accepted_file_types || ['image', 'pdf'];
  const on = Boolean(assignment?.allow_uploads);
  return `<div class="upload-settings ${on ? 'is-on' : ''}" id="upload-settings">
    <label class="toggle-row"><span class="toggle"><input name="allowUploads" type="checkbox" ${on ? 'checked' : ''}><span></span></span>Let students upload files with this homework</label>
    <div class="upload-settings-body" ${on ? '' : 'hidden'}>
      <p class="muted small">Uploads are read into text automatically, so a photo of handwritten Irish goes through the same corrections as anything typed in.</p>
      <div class="file-type-grid">${FILE_TYPE_CHOICES.map((choice) => `
        <label class="file-type"><input type="checkbox" data-file-type="${choice.value}" ${allowed.includes(choice.value) ? 'checked' : ''}>
          <span><strong>${escapeHtml(choice.label)}</strong><small>${escapeHtml(choice.hint)}</small></span></label>`).join('')}</div>
      <div class="upload-settings-row">
        <label class="toggle-row"><span class="toggle"><input name="uploadsRequired" type="checkbox" ${assignment?.uploads_required ? 'checked' : ''}><span></span></span>A file must be uploaded to submit</label>
        <label class="inline-number">Up to <input name="maxFiles" type="number" min="1" max="10" value="${Number(assignment?.max_files || 3)}"> file(s)</label>
      </div>
    </div>
  </div>`;
}

function questionBuilder(question, index, hidden = true) {
  return `<div class="question-builder" data-question><div class="question-builder-head"><strong>Question <span data-question-number>${index + 1}</span></strong><button type="button" class="text-link" data-remove-question>Remove</button></div><div class="form-field"><label>Question</label><textarea data-question-prompt required>${escapeHtml(question.prompt || '')}</textarea></div><div class="form-field"><label>Embedded image, optional</label><input data-question-image type="url" value="${escapeHtml(question.imageUrl || question.image_url || '')}" placeholder="Existing image URL"><input data-question-image-file type="file" accept="image/png,image/jpeg,image/webp,image/gif" style="margin-top:7px"></div><div class="answer-key listening-only" ${hidden ? 'hidden' : ''}><div class="form-field"><label>What a right answer looks like, optional</label><textarea data-question-expected rows="2" placeholder="Leave blank and the marking takes the answer from the story. Type one only if a particular point must count.">${escapeHtml(question.expectedAnswer || question.expected_answer || '')}</textarea></div><div class="form-field marks-field"><label>Marks</label><input data-question-marks type="number" min="0" max="100" value="${Number(question.marks ?? 1)}"></div></div><label class="toggle-row"><span class="toggle"><input data-question-required type="checkbox" ${question.required !== false ? 'checked' : ''}><span></span></span>Required</label></div>`;
}


/* A term of homework from a spreadsheet.
   ------------------------------------------------------------------
   The same shape as the scheduled posts import, for the same reason: the
   planning already exists as a document, and building twelve assignments
   through the form is the work this removes. One row per assignment, questions
   in numbered columns, and nothing written until the file has been read back.
*/
function openAssignmentImport() {
  const classes = state.classes || [];
  const chosen = () => document.getElementById('import-class')?.value || classes[0]?.id;

  modal({
    title: 'Import homework',
    subtitle: 'One row per assignment. Nothing is written until you have seen what it read.',
    wide: true,
    body: `<div class="form-field"><label>Which class</label>
        <select class="select" id="import-class">${classes.map((row) => `<option value="${row.id}">${escapeHtml(classLabel(row))}</option>`).join('')}</select>
      </div>
      <label class="fu-zone" id="hw-zone">
        <input class="fu-input" type="file" id="hw-input" accept=".csv,text/csv">
        <span class="fu-icon">${svg.cloudUp}</span>
        <span class="fu-lead"><b>Click to upload</b> or drag a CSV here</span>
        <span class="fu-hint">Deadline, Title, Instructions, Opens, Deadline type, Story, Q1, Q2, Q3…</span>
      </label>
      <p class="muted small">Put each question in its own column — <b>Q1</b>, <b>Q2</b>, <b>Q3</b>, as many as you need.
        Dates read as ${escapeHtml(classTimezone())} and can be written 25/12/2026 20:00 or 2026-12-25T20:00.
        A deadline with no time on it closes at 11:55pm that night.
        Deadline type is <b>hard</b> (late work refused) or <b>soft</b> (accepted and marked late). Blank means hard.
        <b>Leave Opens blank</b> and each week's homework appears to students at 10am on the Monday of its own week, so a term
        imported in one go arrives a week at a time rather than all at once.</p>
      <p class="muted small"><b>For a listening activity</b>, paste the story into a <b>Story</b> column. That is all it takes: a row with a story
        in it becomes a listening activity. Put what a right answer looks like in <b>A1, A2, A3</b> beside each question, and what it is
        worth in <b>M1, M2, M3</b>. Add <b>Show text</b> with <b>yes</b> if the transcript should start visible; left blank they listen first
        and can press "Show the text" themselves.
        Each assignment is filed against the teaching week its deadline falls in.
        <button type="button" class="text-link" id="hw-template">Download the template</button>.</p>
      <div id="hw-preview"></div>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="hw-import" disabled>Import</button>`,
    onOpen() {
      const input = document.getElementById('hw-input');
      const zone = document.getElementById('hw-zone');
      const preview = document.getElementById('hw-preview');
      const importButton = document.getElementById('hw-import');
      let chosenFile = null;

      document.getElementById('hw-template').addEventListener('click', async () => {
        try {
          const response = await fetch(`/api/admin/classes/${chosen()}/assignment-template`, { credentials: 'same-origin' });
          if (!response.ok) throw new Error('The template could not be prepared.');
          const url = URL.createObjectURL(new Blob([await response.text()], { type: 'text/csv;charset=utf-8' }));
          const link = document.createElement('a');
          link.href = url; link.download = 'assignments-template.csv';
          document.body.append(link); link.click(); link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 0);
        } catch (error) { showToast(error.message, 'error'); }
      });

      const read = async (file) => {
        if (!file) return;
        chosenFile = file;
        preview.innerHTML = '<p class="muted small">Reading…</p>';
        importButton.disabled = true;
        const form = new FormData();
        form.append('file', file);
        let result;
        try { result = await api(`/api/admin/classes/${chosen()}/assignment-preview`, { method: 'POST', body: form }); }
        catch (error) { preview.innerHTML = `<p class="csv-bad">${escapeHtml(error.message)}</p>`; return; }
        preview.innerHTML = assignmentPreview(result);
        importButton.disabled = result.ready === 0;
        importButton.textContent = result.ready
          ? `Create ${result.ready} assignment${result.ready === 1 ? '' : 's'}`
          : 'Nothing to import';
      };

      input.addEventListener('change', () => read(input.files?.[0]));
      // Changing the class re-reads the file: the weeks it is filed against differ.
      document.getElementById('import-class').addEventListener('change', () => read(chosenFile));
      ['dragenter', 'dragover'].forEach((type) => zone.addEventListener(type, (event) => {
        event.preventDefault(); zone.classList.add('is-over');
      }));
      ['dragleave', 'drop'].forEach((type) => zone.addEventListener(type, () => zone.classList.remove('is-over')));
      zone.addEventListener('drop', (event) => { event.preventDefault(); read(event.dataTransfer?.files?.[0]); });

      importButton.addEventListener('click', async () => {
        if (!chosenFile) return;
        const form = new FormData();
        form.append('file', chosenFile);
        importButton.disabled = true;
        try {
          const classId = chosen();
          const result = await api(`/api/admin/classes/${classId}/assignment-import`, { method: 'POST', body: form });
          closeModal();
          state.assignments = await api('/api/admin/assignments');
          renderAdmin();
          showToast(`${result.created} assignment${result.created === 1 ? '' : 's'} created${result.skipped.length ? `, ${result.skipped.length} skipped` : ''}`);
          /* A term of listening activities arrives with no audio, and rendering
             them one dialog at a time is the work the import just removed. */
          if (result.listening) offerBulkRender(classId, result.listening);
        } catch (error) { importButton.disabled = false; showToast(error.message, 'error'); }
      });
    },
  });
}

/* Every row, in file order, with its problems named — a count alone leaves
   somebody guessing which nine of their twelve made it. */
/* Offered straight after an import that brought in stories.
   ------------------------------------------------------------------
   Asked rather than done: reading twelve stories aloud in three dialects is
   thirty six trips to a speech service, which is a decision and not a side
   effect of pressing Import. */
function offerBulkRender(classId, count) {
  modal({
    title: `Read ${count} stor${count === 1 ? 'y' : 'ies'} aloud?`,
    subtitle: 'They are imported. The recordings are a separate step.',
    body: `<p class="muted small">Until a story has been read aloud there is nothing for a student to play.
        Choose the dialects you want and they will all be made now, or leave it and do them one at a time
        from each assignment later.</p>
      <div class="form-field"><label>Dialects</label>
        <div class="dl-choice">
          ${['connacht', 'munster', 'ulster'].map((key) => `<label><input type="checkbox" data-bulk-dialect="${key}" checked> ${DIALECT_LABELS[key]}</label>`).join('')}
        </div>
      </div>
      <div id="bulk-render-status"></div>`,
    footer: `<button class="btn" data-close-modal>Not now</button><button class="btn primary" id="bulk-render-go">Read them aloud</button>`,
    onOpen() {
      document.getElementById('bulk-render-go').addEventListener('click', async (event) => {
        const dialects = [...document.querySelectorAll('[data-bulk-dialect]:checked')].map((box) => box.dataset.bulkDialect);
        if (!dialects.length) return showToast('Choose at least one dialect', 'error');
        const button = event.currentTarget;
        button.disabled = true; button.textContent = 'Reading…';
        const status = document.getElementById('bulk-render-status');
        status.innerHTML = `<p class="muted small">Making ${count * dialects.length} recordings. This takes a moment each.</p>`;
        try {
          const result = await api(`/api/admin/classes/${classId}/listening/render-all`, { method: 'POST', body: { dialects } });
          closeModal();
          showToast(result.failed.length
            ? `${result.made} made, ${result.failed.length} failed: ${result.failed[0].error}`
            : `${result.made} recording${result.made === 1 ? '' : 's'} made`,
          result.failed.length ? 'error' : undefined);
        } catch (error) {
          button.disabled = false; button.textContent = 'Read them aloud';
          status.innerHTML = `<p class="csv-bad">${escapeHtml(error.message)}</p>`;
        }
      });
    },
  });
}

function assignmentPreview(result) {
  return `<div class="csv-summary">
      <span class="csv-ok">${result.ready} ready</span>
      ${result.problems ? `<span class="csv-bad">${result.problems} with problems</span>` : ''}
      <span class="muted small">Times read as ${escapeHtml(result.timezone)}</span>
      ${result.listening ? `<span class="muted small">${result.listening} listening activit${result.listening === 1 ? 'y' : 'ies'}, still to be read aloud</span>` : ''}
    </div>
    <div class="table-wrap"><table class="data-table compact">
      <thead><tr><th>Row</th><th>Title</th><th>Students see it</th><th>Deadline</th><th>Questions</th><th>Week</th><th></th></tr></thead>
      <tbody>${result.rows.map((row) => `<tr class="${row.problems.length ? 'is-bad' : ''}">
        <td>${row.line}</td>
        <td>${escapeHtml(row.title || '—')}${row.hardDeadline ? '' : ' <span class="pill">Soft</span>'}${row.kind === 'listening' ? ' <span class="pill green">Listening</span>' : ''}</td>
        <td>${escapeHtml(row.localVisible || '—')}${row.opensAssumed ? '<b class="csv-note">Monday of that week</b>' : ''}</td>
        <td>${escapeHtml(row.localDeadline || '—')}${row.past && !row.problems.length ? '<b class="csv-note">already passed</b>' : ''}</td>
        <td>${row.questions.length}</td>
        <td>${row.weekLabel ? escapeHtml(fmtWeek(row.weekLabel)) : '<span class="muted small">no matching week</span>'}</td>
        <td>${row.problems.length
          ? `<span class="csv-bad">${escapeHtml(row.problems.join('; '))}</span>`
          : '<span class="csv-ok">will be created</span>'}</td>
      </tr>`).join('')}</tbody>
    </table></div>`;
}

/* What the dialog says once the assignment is actually live.
   ------------------------------------------------------------------
   A listening activity keeps the dialog open so the recordings can be added
   without leaving, which means the usual signal that something worked, the
   dialog closing, is not available. Saying so on the page is what replaces it.

   The footer changes too. Until it is saved the way out is Cancel, which is
   right. Afterwards the work is on the server and Cancel is a lie, so the way
   out becomes Done. */
function markAssignmentSaved(saved, payload) {
  /* Relabelled rather than rebuilt. Replacing the footer would throw away the
     save button's listener along with the button, and leave something that
     looks like a button and does nothing. */
  const leave = document.querySelector('.modal-footer [data-close-modal]');
  if (leave) leave.textContent = 'Done';
  const save = document.getElementById('save-assignment');
  if (save) save.textContent = 'Save changes';

  const head = document.querySelector('.modal-body');
  if (head && !document.getElementById('assignment-live')) {
    const when = payload.visibleAt ? fmtDate(payload.visibleAt, { weekday: true, time: true, dateStyle: 'medium' }) : null;
    head.insertAdjacentHTML('afterbegin', `<div class="success-banner" id="assignment-live">
      <strong>Published.</strong> ${when ? `Students see it from ${escapeHtml(when)}.` : 'Students can see it now.'}
      Add the recordings below, then press Done.</div>`);
  }
}

/* A web address as somebody pasted it.
   ------------------------------------------------------------------
   A link copied out of a browser bar often arrives without its scheme, and the
   server quite reasonably refuses it as not a URL. Adding the https back is not
   a guess: there is nothing else it could have meant. */
function tidyUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

/* Dragging an assignment to another day.
   ------------------------------------------------------------------
   The deadline lands on the day it was dropped on, at the time it already had.
   The date it becomes visible moves by the same number of days. The maths is
   the server's, in the class's timezone, so a drag across the clock change
   keeps eight o'clock as eight o'clock; the browser only says which day.

   A drag is easy to do by accident, so the toast that confirms it carries an
   Undo, which is the same move back to the day it came from. */
function bindAssignmentDrag() {
  document.querySelectorAll('[data-drag-assignment]').forEach((chip) => {
    chip.addEventListener('dragstart', (event) => {
      event.dataTransfer.effectAllowed = 'move';
      // The day it is being dragged from, as drawn, travels with it.
      event.dataTransfer.setData('text/plain', `assignment:${chip.dataset.dragAssignment}:${chip.closest('.calendar-day')?.dataset.dropOn || ''}`);
      chip.classList.add('is-dragging');
    });
    chip.addEventListener('dragend', () => {
      chip.classList.remove('is-dragging');
      document.querySelectorAll('.calendar-day.is-over').forEach((day) => day.classList.remove('is-over'));
    });
  });

  document.querySelectorAll('.calendar-day[data-drop-on]').forEach((day) => {
    day.addEventListener('dragover', (event) => {
      if (!document.querySelector('[data-drag-assignment].is-dragging')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      day.classList.add('is-over');
    });
    day.addEventListener('dragleave', (event) => {
      if (!day.contains(event.relatedTarget)) day.classList.remove('is-over');
    });
    day.addEventListener('drop', async (event) => {
      const payload = event.dataTransfer.getData('text/plain') || '';
      if (!payload.startsWith('assignment:')) return;
      event.preventDefault();
      day.classList.remove('is-over');
      const [, assignmentId, fromDate] = payload.split(':');
      if (fromDate === day.dataset.dropOn) return;
      await moveAssignment(assignmentId, day.dataset.dropOn, { fromDate });
    });
  });
}

/* Undo is the exact instants the move started from, written back verbatim. */
async function undoMove(assignmentId, previous) {
  try {
    const result = await api(`/api/admin/assignments/${assignmentId}/move`, { method: 'PATCH', body: { restore: previous } });
    state.assignments = await api('/api/admin/assignments');
    await renderAdmin();
    showToast(`Put back to ${fmtDate(result.reopened_until || result.deadline_at, { weekday: true, time: true, dateStyle: 'short' })}`);
  } catch (error) { showToast(error.message, 'error'); }
}

async function moveAssignment(assignmentId, onDate, { undoing = false, fromDate = null } = {}) {
  try {
    const result = await api(`/api/admin/assignments/${assignmentId}/move`, { method: 'PATCH', body: { onDate, ...(fromDate ? { fromDate } : {}) } });
    if (!result.moved) return;
    state.assignments = await api('/api/admin/assignments');
    await renderAdmin();
    const when = fmtDate(result.reopened_until || result.deadline_at, { weekday: true, time: true, dateStyle: 'short' });
    showToast(
      undoing ? `Put back to ${when}` : `Moved to ${when}${result.keptVisible ? '. Students could already see it, so it stays visible' : ''}`,
      '',
      undoing ? null : { label: 'Undo', action: () => undoMove(assignmentId, result.previous) },
    );
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function openAssignmentModal(assignment = null, defaultClassId = null, prefillDeadline = null) {
  /* What the recordings attach to.
     ------------------------------------------------------------------
     A recording belongs to an assignment, so there is nothing to upload against
     until one exists. Rather than sending the teacher away to save and come
     back, the first save turns this from a create into an edit in place: the
     recordings block goes live underneath them and they carry on. */
  let saved = assignment;

  modal({
    title: assignment ? 'Edit assignment' : 'Create assignment', subtitle: 'Students complete multiple questions one at a time. Drafts save automatically.', wide: true,
    body: assignmentForm(assignment, defaultClassId, prefillDeadline),
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="save-assignment">${assignment ? 'Save changes' : 'Publish assignment'}</button>`,
    onOpen() {
      const form = document.getElementById('assignment-form');
      bindFormatBars(form);
      const showListening = () => {
        const on = form.kind.value === 'listening';
        document.querySelectorAll('.listening-only').forEach((field) => { field.hidden = !on; });
        document.querySelectorAll('.kind-card').forEach((card) => {
          card.classList.toggle('is-on', card.querySelector('input').checked);
        });
        if (on) renderListeningPanel(saved);
      };
      form.querySelectorAll('[name="kind"]').forEach((radio) => radio.addEventListener('change', showListening));
      showListening();
      document.getElementById('add-question').addEventListener('click', () => {
        document.getElementById('question-list').insertAdjacentHTML('beforeend', questionBuilder({}, document.querySelectorAll('[data-question]').length, form.kind.value !== 'listening'));
        bindQuestionRemoval();
      });
      bindQuestionRemoval();
      const uploadToggle = form.allowUploads;
      const uploadBody = document.querySelector('.upload-settings-body');
      uploadToggle.addEventListener('change', () => {
        uploadBody.hidden = !uploadToggle.checked;
        document.getElementById('upload-settings').classList.toggle('is-on', uploadToggle.checked);
      });
      document.getElementById('save-assignment').addEventListener('click', async () => {
        try {
          const filesInput = document.getElementById('assignment-files');
          const resources = [...document.querySelectorAll('[data-existing-resource]')].map((element) => JSON.parse(element.dataset.existingResource));
          if (filesInput.files.length) {
            const upload = new FormData();
            [...filesInput.files].forEach((file) => upload.append('files', file));
            const uploaded = await api('/api/admin/uploads', { method: 'POST', body: upload });
            /* The upload answers with `url`; the assignment wants `fileUrl`.
               Spreading the answer straight in sent the wrong key, and every
               attached handout was refused on save from the day the portal
               shipped, behind an error that blamed the title. */
            resources.push(...uploaded.files.map((file) => ({
              fileName: file.fileName, fileUrl: file.url, mimeType: file.mimeType || '',
            })));
          }
          const fd = new FormData(form);
          const questionElements = [...document.querySelectorAll('[data-question]')];
          const questions = [];
          for (const element of questionElements) {
            let imageUrl = element.querySelector('[data-question-image]').value || null;
            const imageFile = element.querySelector('[data-question-image-file]').files[0];
            if (imageFile) {
              const imageUpload = new FormData();
              imageUpload.append('files', imageFile);
              const uploadedImage = await api('/api/admin/uploads', { method: 'POST', body: imageUpload });
              imageUrl = uploadedImage.files[0]?.url || imageUrl;
            }
            const prompt = element.querySelector('[data-question-prompt]').value.trim();
            const expectedAnswer = element.querySelector('[data-question-expected]')?.value.trim() || '';
            /* A block added with the Add question button and then left entirely
               empty carries no intent, so it is dropped rather than refused.
               Pressing a button and changing your mind should not be an error
               message about a question you did not ask. */
            if (!prompt && !expectedAnswer && !imageUrl) continue;
            questions.push({
              prompt,
              imageUrl,
              required: element.querySelector('[data-question-required]').checked,
              expectedAnswer,
              marks: Number(element.querySelector('[data-question-marks]')?.value) || 1,
            });
          }
          const payload = {
            classId: assignment?.class_id || fd.get('classId'),
            title: fd.get('title'), instructions: fd.get('instructions'), loomUrl: tidyUrl(fd.get('loomUrl')),
            visibleAt: fromZonedInput(fd.get('visibleAt')), deadlineAt: fromZonedInput(fd.get('deadlineAt')),
            hardDeadline: form.deadlineKind.value === 'hard', remindersEnabled: form.remindersEnabled.checked,
            allowUploads: form.allowUploads.checked,
            uploadsRequired: form.uploadsRequired.checked,
            acceptedFileTypes: [...document.querySelectorAll('[data-file-type]:checked')].map((box) => box.dataset.fileType),
            maxFiles: Number(form.maxFiles.value) || 3,
            status: assignment?.status || 'published', questions, resources,
            kind: form.kind.value,
            listeningText: fd.get('listeningText') || '',
            listeningTextShown: form.listeningTextShown.checked,
          };
          const written = await api(saved ? `/api/admin/assignments/${saved.id}` : '/api/admin/assignments',
            { method: saved ? 'PUT' : 'POST', body: payload });
          const wasNew = !saved;
          if (wasNew) saved = { ...written, ...payload };
          state.assignments = await api('/api/admin/assignments');

          /* A listening activity is not finished until it has something to
             play, so the dialog stays open on the recordings rather than
             closing on a story nobody can hear. Everything else closes, which
             is what it did before and what a written assignment wants. */
          if (payload.kind === 'listening') {
            showToast(wasNew ? 'Published. Now add the recordings.' : 'Assignment updated');
            /* Said on the page rather than only in a toast that is gone in three
               seconds. The dialog staying open is the right thing for a
               listening activity, but without this it reads as nothing having
               happened, and the only way out said Cancel. */
            markAssignmentSaved(saved, payload);
            await renderListeningPanel(saved);
            document.getElementById('listening-render')?.closest('.form-block')
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            renderAdmin();
            return;
          }
          closeModal(); await renderAdmin(); showToast(wasNew ? 'Assignment published' : 'Assignment updated');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

/* Having the story read aloud.
   ------------------------------------------------------------------
   A separate step from saving the text, because ABAIR takes a few seconds per
   dialect and a teacher fixing a typo should not wait for three recordings to
   find out whether the typo is fixed.

   Only offered on a saved assignment: there is nothing to attach a recording to
   until the story has an id. */
async function renderListeningPanel(assignment) {
  const host = document.getElementById('listening-render');
  if (!host) return;
  if (!assignment) {
    host.innerHTML = `<p class="listen-wait">${svg.upload} Write the story and the questions first, then press
      <b>Publish assignment</b>. The upload buttons appear here straight afterwards, without leaving this screen.</p>`;
    return;
  }
  host.innerHTML = '<p class="muted small">Checking the recordings…</p>';
  let data;
  try { data = await api(`/api/admin/assignments/${assignment.id}/listening`); }
  catch (error) { host.innerHTML = `<p class="csv-bad">${escapeHtml(error.message)}</p>`; return; }

  /* One recording is the normal case.
     ------------------------------------------------------------------
     Most stories are read once, by one person, and that is the whole job. Four
     empty rows headed Connacht, Munster, Ulster and Standard made it look like
     four recordings were expected, and asked a teacher holding a single file to
     first decide which dialect it counted as.

     So the plain upload comes first and asks nothing. Dialects are underneath,
     for the teacher who does have more than one, and stay out of the way for
     everybody else. */
  const done = data.dialects.filter((dialect) => dialect.state === 'ready');
  const plain = done.length <= 1;
  const only = done[0] || null;

  const row = (dialect, showDialectName) => {
    const has = dialect.state === 'ready';
    const state = {
      none: '<span class="muted small">Nothing yet</span>',
      pending: '<span class="muted small">Working…</span>',
      ready: dialect.stale
        ? '<span class="csv-bad">Read from an older version of the story</span>'
        : `<span class="csv-ok">${dialect.source === 'upload' ? 'Uploaded' : 'Synthesised'}${dialect.sizeBytes ? ` · ${escapeHtml(fmtBytes(dialect.sizeBytes))}` : ''}${dialect.originalName ? ` · ${escapeHtml(dialect.originalName)}` : ''}</span>`,
      failed: `<span class="csv-bad">${escapeHtml(dialect.error || 'Failed')}</span>`,
    }[dialect.state] || '';

    return `<div class="listen-render-row">
      <div class="listen-render-who">
        ${showDialectName ? `<strong>${escapeHtml(dialect.label)}</strong><span class="muted small">${escapeHtml(dialect.hint)}</span>` : '<strong>The recording</strong>'}
        <div>${state}</div>
      </div>
      <div class="listen-render-actions">
        ${has ? `<audio class="listen-audio" controls preload="none" src="/api/media/listening/${assignment.id}/${dialect.key}"></audio>` : ''}
        <label class="btn small listen-upload">
          <input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm,.flac,.aac,.aiff" hidden data-upload-dialect="${dialect.key}">
          ${has ? 'Replace' : 'Upload a recording'}
        </label>
        ${dialect.synthesisable && data.configured
          ? `<button type="button" class="btn small" data-render-dialect="${dialect.key}">${has ? 'Read it out instead' : 'Read it out'}</button>` : ''}
        ${has ? `<button type="button" class="btn small danger" data-remove-dialect="${dialect.key}">Remove</button>` : ''}
      </div>
      ${has ? `<div class="listen-render-label">
        <label>${showDialectName ? 'What students see on the tab' : 'Say which dialect it is, optional'}
          <input type="text" maxlength="60" placeholder="${showDialectName ? escapeHtml(dialect.label) : 'Connacht, Corca Dhuibhne…'}" value="${escapeHtml(dialect.tag || '')}" data-label-dialect="${dialect.key}">
        </label>
        <span class="muted small">${showDialectName
          ? `Leave it blank to just say ${escapeHtml(dialect.label)}.`
          : 'Left blank, students just get the player with no label on it.'}</span>
      </div>` : ''}
    </div>`;
  };

  /* A single recording is filed under standard, which means no particular
     dialect. The student sees no tag unless the teacher writes one, so nothing
     claims to be a dialect it was never said to be. */
  const single = only || data.dialects.find((dialect) => dialect.key === 'standard');
  const others = data.dialects.filter((dialect) => dialect.key !== single?.key);
  const moreOpen = done.length > 1;

  host.innerHTML = plain
    ? `<div class="listen-render-rows">${row(single, false)}</div>
       <p class="muted small">MP3, M4A, WAV, OGG, FLAC or WebM, up to 60 MB. One recording is all most stories need.</p>
       <details class="listen-more" ${moreOpen ? 'open' : ''}>
         <summary>Add more, one per dialect</summary>
         <p class="muted small">Only if you have separate recordings. Students then choose which to listen to.</p>
         <div class="listen-render-rows">${others.map((dialect) => row(dialect, true)).join('')}</div>
       </details>`
    : `<div class="listen-render-rows">${data.dialects.map((dialect) => row(dialect, true)).join('')}</div>
       <p class="muted small">One recording per dialect. MP3, M4A, WAV, OGG, FLAC or WebM, up to 60 MB.
         Students pick which one to listen to and see the tag you give it.</p>`;
  host.insertAdjacentHTML('beforeend', '<div id="listen-upload-status"></div>');

  const status = document.getElementById('listen-upload-status');
  const again = () => renderListeningPanel(assignment);

  host.querySelectorAll('[data-upload-dialect]').forEach((input) => input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    status.innerHTML = `<p class="muted small">Uploading ${escapeHtml(file.name)}…</p>`;
    const body = new FormData();
    body.append('file', file);
    body.append('dialect', input.dataset.uploadDialect);
    try {
      await api(`/api/admin/assignments/${assignment.id}/listening/upload`, { method: 'POST', body });
      status.innerHTML = '';
      showToast('Recording uploaded');
      again();
    } catch (error) {
      status.innerHTML = `<p class="csv-bad">${escapeHtml(error.message)}</p>`;
    }
  }));

  /* Saved as it is typed rather than behind a button. It is one short field and
     a teacher who typed a tag and closed the dialog would reasonably expect it
     to be there when they came back. */
  host.querySelectorAll('[data-label-dialect]').forEach((input) => input.addEventListener('change', async () => {
    try {
      await api(`/api/admin/assignments/${assignment.id}/listening/${input.dataset.labelDialect}`,
        { method: 'PATCH', body: { label: input.value.trim() } });
      showToast('Tag saved');
    } catch (error) { showToast(error.message, 'error'); }
  }));

  host.querySelectorAll('[data-remove-dialect]').forEach((button) => button.addEventListener('click', async () => {
    const dialect = button.dataset.removeDialect;
    const sure = await askConfirm({
      title: `Remove the ${dialect} recording?`,
      message: 'Students will no longer be offered it. The story and the questions stay as they are.',
      confirmLabel: 'Remove it', danger: true,
    });
    if (!sure) return;
    try {
      await api(`/api/admin/assignments/${assignment.id}/listening/${dialect}`, { method: 'DELETE' });
      showToast('Recording removed');
      again();
    } catch (error) { showToast(error.message, 'error'); }
  }));

  host.querySelectorAll('[data-render-dialect]').forEach((button) => button.addEventListener('click', async () => {
    const label = button.textContent;
    button.disabled = true; button.textContent = 'Reading…';
    try {
      const result = await api(`/api/admin/assignments/${assignment.id}/listening/render`,
        { method: 'POST', body: { dialects: [button.dataset.renderDialect] } });
      const failed = result.results.filter((item) => item.state === 'failed');
      showToast(failed.length ? failed[0].error : 'Recording ready', failed.length ? 'error' : undefined);
    } catch (error) { showToast(error.message, 'error'); }
    button.disabled = false; button.textContent = label;
    again();
  }));
}

function bindQuestionRemoval() {
  document.querySelectorAll('[data-remove-question]').forEach((button) => {
    button.onclick = () => {
      if (document.querySelectorAll('[data-question]').length <= 1) return showToast('At least one question is required', 'error');
      button.closest('[data-question]').remove();
      document.querySelectorAll('[data-question-number]').forEach((element, index) => { element.textContent = index + 1; });
    };
  });
}

function bindAssignmentCalendar() {
  document.querySelectorAll('[data-assignment-view]').forEach((button) => button.addEventListener('click', async () => {
    state.assignmentView = button.dataset.assignmentView;
    await renderAdmin();
  }));
  document.querySelectorAll('[data-assignment-step]').forEach((button) => button.addEventListener('click', async () => {
    const step = Number(button.dataset.assignmentStep);
    if (!step) state.assignmentMonth = null;
    else {
      const cursor = state.assignmentMonth ? new Date(state.assignmentMonth) : new Date();
      state.assignmentMonth = new Date(cursor.getFullYear(), cursor.getMonth() + step, 1).toISOString();
    }
    await renderAdmin();
  }));
  document.getElementById('assignment-class-filter')?.addEventListener('change', async (event) => {
    state.assignmentClassId = event.target.value || null;
    await renderAdmin();
  });
  document.getElementById('show-archived')?.addEventListener('change', async (event) => {
    state.showArchived = event.target.checked;
    await renderAdmin();
  });
  // Clicking a day opens the create form with that deadline already filled in.
  document.querySelectorAll('[data-add-on]').forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    openAssignmentModal(null, state.assignmentClassId, `${button.dataset.addOn}T18:00`);
  }));
  document.querySelectorAll('[data-archive-assignment]').forEach((button) => button.addEventListener('click', async () => {
    const archived = button.dataset.archived === 'true';
    try {
      await api(`/api/admin/assignments/${button.dataset.archiveAssignment}/archive`, { method: 'POST', body: { archived: !archived } });
      await renderAdmin();
      showToast(archived ? 'Assignment restored' : 'Assignment archived');
    } catch (error) { showToast(error.message, 'error'); }
  }));
  document.querySelectorAll('[data-delete-assignment]').forEach((button) => button.addEventListener('click', () => confirmDeleteAssignment(button.dataset.deleteAssignment)));
  document.getElementById('calendar-subscribe')?.addEventListener('click', openCalendarSubscribeModal);
}

/* Deleting takes the students' work with it, so the count comes first and archive
   is offered as the thing you probably meant. */
async function confirmDeleteAssignment(id) {
  let impact;
  try { impact = await api(`/api/admin/assignments/${id}/impact`); }
  catch (error) { return showToast(error.message, 'error'); }

  const { submissions, returned, drafts, assignment } = impact;
  const detail = submissions
    ? `<div class="error-banner"><strong>${submissions} student submission${submissions === 1 ? '' : 's'} will be deleted permanently.</strong>${returned ? ` ${returned} of ${returned === 1 ? 'them has' : 'them have'} already had feedback returned.` : ''}</div>
       <p class="muted small">Archiving keeps the work and the feedback, and removes the assignment from the tracker and from what students see. That is usually what you want.</p>`
    : `<p class="muted small">Nothing has been submitted${drafts ? `, though ${drafts} student${drafts === 1 ? ' has' : 's have'} an unfinished draft` : ''}. This assignment can be deleted cleanly.</p>`;

  modal({
    title: `Delete “${assignment.title}”?`,
    subtitle: 'This cannot be undone.',
    body: detail,
    footer: `<button class="btn" data-close-modal>Cancel</button>
      ${submissions ? `<button class="btn" id="archive-instead">Archive instead</button>` : ''}
      <button class="btn danger" id="confirm-delete">Delete${submissions ? ` and remove ${submissions} submission${submissions === 1 ? '' : 's'}` : ''}</button>`,
    onOpen() {
      document.getElementById('archive-instead')?.addEventListener('click', async () => {
        try {
          await api(`/api/admin/assignments/${id}/archive`, { method: 'POST', body: { archived: true } });
          closeModal(); await renderAdmin(); showToast('Assignment archived, submissions kept');
        } catch (error) { showToast(error.message, 'error'); }
      });
      document.getElementById('confirm-delete').addEventListener('click', async () => {
        try {
          await api(`/api/admin/assignments/${id}?confirmSubmissions=${submissions}`, { method: 'DELETE' });
          closeModal(); await renderAdmin(); showToast('Assignment deleted');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

/* Subscribing beats downloading: the calendar app re-reads the feed, so a moved
   deadline or a new assignment turns up without anyone adding it again. */
async function openCalendarSubscribeModal() {
  let feed;
  try { feed = await api('/api/admin/calendar-feed'); }
  catch (error) { return showToast(error.message, 'error'); }

  const webcal = feed.url.replace(/^https?:/, 'webcal:');
  modal({
    title: 'Add deadlines to your calendar',
    subtitle: 'Subscribe once and it stays up to date on its own.',
    body: `
      <p class="muted small">This link is private to you. Anyone who has it can read your deadlines, so treat it like a password.</p>
      <div class="form-field"><label for="feed-url">Your calendar link</label><input id="feed-url" readonly value="${escapeHtml(feed.url)}"></div>
      <div class="actions"><button class="btn" id="copy-feed">Copy link</button><a class="btn primary" href="${escapeHtml(webcal)}">Open in your calendar app</a></div>
      <div class="section-title">How to add it</div>
      <ul class="how-to">
        <li><strong>iPhone or Mac:</strong> tap <em>Open in your calendar app</em>, or Calendar → File → New Calendar Subscription and paste the link.</li>
        <li><strong>Google Calendar:</strong> Other calendars → From URL → paste the link.</li>
        <li><strong>Outlook:</strong> Add calendar → Subscribe from web → paste the link.</li>
      </ul>
      <p class="muted small">Calendar apps refresh on their own schedule, often only every few hours. The feed carries every published deadline across your classes.</p>`,
    footer: `<button class="btn danger" id="rotate-feed">Reset link</button><button class="btn primary" data-close-modal>Done</button>`,
    onOpen() {
      document.getElementById('copy-feed').addEventListener('click', async () => {
        const input = document.getElementById('feed-url');
        try { await navigator.clipboard.writeText(input.value); showToast('Link copied'); }
        catch { input.select(); showToast('Press Cmd+C to copy'); }
      });
      document.getElementById('rotate-feed').addEventListener('click', async () => {
        if (!await askConfirm({ title: 'Reset your calendar link?', message: 'Any calendar already subscribed stops updating until you add the new link. Use this if you think someone else has the old one.', confirmLabel: 'Reset link', danger: true })) return;
        try {
          const next = await api('/api/admin/calendar-feed/rotate', { method: 'POST' });
          document.getElementById('feed-url').value = next.url;
          showToast('Link reset. Re-add it in your calendar app.');
        } catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

function openReopenModal(id) {
  modal({
    title: 'Reopen assignment', subtitle: 'Set a new closing time for students who still need to submit.',
    body: `<div class="form-field"><label>Reopen until</label><input id="reopen-until" type="datetime-local" value="${toZonedInput(new Date(Date.now() + 2 * 86400000))}"><div class="muted small">Times are ${escapeHtml(classTimezone())} (${escapeHtml(timezoneAbbreviation())}).</div></div>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="confirm-reopen">Reopen assignment</button>`,
    onOpen() {
      document.getElementById('confirm-reopen').addEventListener('click', async () => {
        try { await api(`/api/admin/assignments/${id}/reopen`, { method: 'POST', body: { reopenedUntil: fromZonedInput(document.getElementById('reopen-until').value) } }); closeModal(); await renderAdmin(); showToast('Assignment reopened'); }
        catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

function bindAttendance() {
  const classSelect = document.getElementById('attendance-class');
  if (!classSelect) return;
  const loadWeeks = async () => {
    const data = await api(`/api/admin/tracker/${classSelect.value}`);
    document.getElementById('attendance-week').innerHTML = data.weeks.map((week) => `<option value="${week.id}">Week of ${fmtWeek(week.week_start)}</option>`).join('');
  };
  classSelect.addEventListener('change', loadWeeks); loadWeeks();
  renderZoomAttendance();
  document.getElementById('zoom-att-sync')?.addEventListener('click', async (event) => {
    const button = event.currentTarget; button.disabled = true; button.textContent = 'Asking Zoom\u2026';
    try {
      const result = await api('/api/admin/zoom/attendance/sync', { method: 'POST', body: { all: false } });
      const fresh = (result.classes || []).reduce((a, c) => a + (c.newSittings || 0), 0);
      showToast(result.ok === false ? result.reason : `${fresh} new sitting${fresh === 1 ? '' : 's'} read from Zoom`);
      renderZoomAttendance();
    } catch (error) { showToast(error.message, 'error'); }
    button.disabled = false; button.textContent = 'Sync new sittings';
  });
  document.getElementById('attendance-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const result = await api('/api/admin/attendance/import', { method: 'POST', body: new FormData(event.currentTarget) });
      modal({ title: 'Attendance imported', subtitle: `${result.rows.filter((row) => row.matched).length} students matched`, body: `<div class="table-wrap"><table class="data-table"><thead><tr><th>Student</th><th>Status</th><th>Minutes</th></tr></thead><tbody>${result.rows.map((row) => `<tr><td>${escapeHtml(row.name || row.email || 'Unknown')}</td><td><span class="pill ${row.matched ? 'green' : 'red'}">${row.matched ? escapeHtml(row.status) : 'Unmatched'}</span></td><td>${row.minutes ?? '—'}</td></tr>`).join('')}</tbody></table></div>`, footer: `<button class="btn primary" data-close-modal>Done</button>` });
    } catch (error) { showToast(error.message, 'error'); }
  });
}

/* What Zoom saw, class by class: every sitting, who was placed, who was
   not. A name Zoom shows that the portal could not place is matched here
   once and remembered. */
async function renderZoomAttendance() {
  const holder = document.getElementById('zoom-attendance');
  if (!holder) return;
  let data;
  try { data = await api('/api/admin/zoom/attendance'); }
  catch (error) { holder.innerHTML = `<p class="muted small">${escapeHtml(error.message)}</p>`; return; }
  if (!data.configured) {
    holder.innerHTML = `<div class="notice warning"><strong>The Zoom account is not connected.</strong><span>Under Settings, the Zoom account card takes the Account ID, Client ID and Client Secret of a Server-to-Server app. Once it is in, attendance reads itself after every class and the past can be filled in from here.</span></div>`;
    return;
  }
  if (!data.classes.length) {
    holder.innerHTML = '<p class="muted small">No class has a Zoom link yet. Put the webinar link in Class setup and its attendance can be read.</p>';
    return;
  }
  const dayName = (d) => ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][d] || '';
  holder.innerHTML = data.classes.map((klass) => {
    const last = klass.sittings[0];
    const unplaced = klass.sittings.reduce((a, s) => a + (s.unmatched || 0), 0);
    return `<div class="zoom-att-class" data-class="${klass.id}">
      <div class="zoom-att-head">
        <div><strong>${escapeHtml(klass.label)}</strong><span class="muted small"> · ${escapeHtml(dayName(klass.dayOfWeek))} ${escapeHtml(String(klass.startTime || '').slice(0, 5))} · Zoom ${escapeHtml(klass.zoomIds.join(', '))}${klass.active ? '' : ' · class not active'}</span>
          <div class="muted small">${klass.sittings.length ? `${klass.sittings.length} sitting${klass.sittings.length === 1 ? '' : 's'} on record, latest ${escapeHtml(fmtDate(last.startedAt, { dateStyle: 'medium' }))}${unplaced ? `, <b>${unplaced} name${unplaced === 1 ? '' : 's'} not placed</b>` : ''}` : 'Nothing read from Zoom yet.'}</div></div>
        <div class="zoom-att-actions">
          <button class="btn small" data-zoom-att-sync="${klass.id}">Sync new</button>
          <button class="btn small" data-zoom-att-all="${klass.id}" title="Every past sitting Zoom still has for this webinar">Fill in the past</button>
        </div>
      </div>
      ${klass.sittings.length ? `<div class="table-wrap"><table class="data-table compact"><thead><tr><th>Sitting</th><th>Length</th><th>Week</th><th>Placed</th><th>Not placed</th><th></th></tr></thead><tbody>
        ${klass.sittings.map((s) => `<tr>
          <td>${escapeHtml(fmtDate(s.startedAt, { dateStyle: 'medium', time: true, weekday: true }))}</td>
          <td>${s.durationMinutes ? `${s.durationMinutes} min` : ''}</td>
          <td>${s.weekStart ? escapeHtml(fmtWeek(s.weekStart)) : '<span class="muted">no teaching week</span>'}</td>
          <td class="n">${s.matched}</td>
          <td class="n">${s.unmatched ? `<b>${s.unmatched}</b>` : '0'}</td>
          <td><button class="btn small" data-zoom-att-people="${s.id}" data-class="${klass.id}">Who</button></td>
        </tr>`).join('')}
      </tbody></table></div>` : ''}
    </div>`;
  }).join('');

  const sync = async (button, body, label) => {
    button.disabled = true; button.textContent = 'Asking Zoom\u2026';
    try {
      const result = await api('/api/admin/zoom/attendance/sync', { method: 'POST', body });
      if (result.ok === false) showToast(result.reason, 'error');
      else showToast(`${result.newSittings} new sitting${result.newSittings === 1 ? '' : 's'} read${result.errors?.length ? `, ${result.errors.length} could not be: ${result.errors[0]}` : ''}`, result.errors?.length ? 'error' : undefined);
      renderZoomAttendance();
    } catch (error) { showToast(error.message, 'error'); button.disabled = false; button.textContent = label; }
  };
  holder.querySelectorAll('[data-zoom-att-sync]').forEach((b) => b.addEventListener('click', () => sync(b, { classId: b.dataset.zoomAttSync, all: false }, 'Sync new')));
  holder.querySelectorAll('[data-zoom-att-all]').forEach((b) => b.addEventListener('click', () => sync(b, { classId: b.dataset.zoomAttAll, all: true }, 'Fill in the past')));
  holder.querySelectorAll('[data-zoom-att-people]').forEach((b) => b.addEventListener('click', () => {
    const klass = data.classes.find((k) => k.id === b.dataset.class);
    const sitting = klass?.sittings.find((s) => s.id === b.dataset.zoomAttPeople);
    if (sitting) openSittingPeople(klass, sitting);
  }));
}

/* One sitting's people. The unplaced ones get a dropdown of the class, and
   a choice is remembered for every sitting before and after. */
async function openSittingPeople(klass, sitting) {
  let roster = [];
  try { roster = (await api(`/api/admin/tracker/${klass.id}`)).students || []; } catch { roster = []; }
  const people = [...sitting.people].sort((a, b) => (a.studentId ? 1 : 0) - (b.studentId ? 1 : 0) || b.minutes - a.minutes);
  modal({
    title: `${escapeHtml(klass.label)}, ${escapeHtml(fmtDate(sitting.startedAt, { dateStyle: 'medium', weekday: true }))}`,
    subtitle: `${sitting.matched} placed, ${sitting.unmatched} not. Thirty minutes or more counts as live.`,
    wide: true,
    body: `<div class="table-wrap"><table class="data-table compact"><thead><tr><th>On Zoom as</th><th>Minutes</th><th>Student</th></tr></thead><tbody>
      ${people.map((p, i) => `<tr>
        <td>${escapeHtml(p.name || '')}${p.email ? `<br><span class="muted small">${escapeHtml(p.email)}</span>` : ''}</td>
        <td class="n">${p.minutes}</td>
        <td>${p.studentId ? escapeHtml(p.studentName || '') : `<div class="zoom-att-match"><select class="select compact" data-match-person="${i}"><option value="">Not a student</option>${roster.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}</select><button class="btn small" data-match-save="${i}">Remember</button></div>`}</td>
      </tr>`).join('')}
    </tbody></table></div>`,
    footer: '<button class="btn primary" data-close-modal>Close</button>',
    onOpen() {
      document.querySelectorAll('[data-match-save]').forEach((button) => button.addEventListener('click', async () => {
        const i = Number(button.dataset.matchSave);
        const studentId = document.querySelector(`[data-match-person="${i}"]`)?.value;
        if (!studentId) return showToast('Choose the student first.', 'error');
        button.disabled = true;
        try {
          const result = await api('/api/admin/zoom/attendance/identity', { method: 'POST', body: { studentId, email: people[i].email || '', name: people[i].name || '' } });
          showToast(`Remembered. ${result.placed} sitting${result.placed === 1 ? '' : 's'} updated.`);
          closeModal();
          renderZoomAttendance();
        } catch (error) { showToast(error.message, 'error'); button.disabled = false; }
      }));
    },
  });
}

function bindReminderSettings() {
  document.getElementById('save-reminders')?.addEventListener('click', saveReminders);
  document.getElementById('save-nudge')?.addEventListener('click', async () => {
    try {
      await api('/api/settings/nudge', { method: 'PUT', body: {
        checkinSubject: document.getElementById('nudge-checkin-subject').value,
        checkinBody: document.getElementById('nudge-checkin-body').value,
        homeworkSubject: document.getElementById('nudge-homework-subject').value,
        homeworkBody: document.getElementById('nudge-homework-body').value,
      } });
      showToast('Reminder wording saved');
    } catch (error) { showToast(error.message, 'error'); }
  });
  document.getElementById('save-email')?.addEventListener('click', saveEmailSettings);
  document.getElementById('test-email')?.addEventListener('click', testEmail);
  if (document.getElementById('email-pause-card')) loadEmailPause();
  if (document.getElementById('reminder-audit-card')) loadReminderAudit();
  document.getElementById('send-checkin-now')?.addEventListener('click', openCheckinReminderModal);
  document.getElementById('run-reminders')?.addEventListener('click', async () => {
    try { await api('/api/admin/reminders/run', { method: 'POST' }); showToast('Reminder cycle completed'); }
    catch (error) { showToast(error.message, 'error'); }
  });
}

async function saveReminders() {
  const data = { enabled: document.getElementById('reminders-enabled').checked };
  ['tomorrow', 'twoHours', 'thirtyMinutes'].forEach((key) => {
    data[key] = { enabled: document.querySelector(`[data-reminder-enabled="${key}"]`).checked, subject: document.querySelector(`[data-reminder-subject="${key}"]`).value, body: document.querySelector(`[data-reminder-body="${key}"]`).value };
  });
  try { await api('/api/settings/reminders', { method: 'PUT', body: data }); showToast('Reminder sequence saved'); }
  catch (error) { showToast(error.message, 'error'); }
}

async function saveEmailSettings() {
  const data = {
    provider: document.getElementById('email-provider').value, fromName: document.getElementById('email-from-name').value,
    fromAddress: document.getElementById('email-from-address').value, replyTo: document.getElementById('email-reply-to').value,
    webhookUrl: document.getElementById('email-webhook').value, smtpHost: document.getElementById('smtp-host').value,
    smtpPort: Number(document.getElementById('smtp-port').value) || 587,
    smtpSecure: document.getElementById('smtp-secure').checked,
    smtpUser: document.getElementById('smtp-user').value, smtpPassword: document.getElementById('smtp-password').value,
  };
  try { await api('/api/settings/email', { method: 'PUT', body: data }); showToast('Email settings saved'); }
  catch (error) { showToast(error.message, 'error'); }
}

function testEmail() {
  modal({
    title: 'Send test email', body: `<div class="form-field"><label>Recipient</label><input id="test-email-address" type="email" value="${escapeHtml(state.user.email)}"></div>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="send-test-email">Send test</button>`,
    onOpen() {
      document.getElementById('send-test-email').addEventListener('click', async () => {
        try { await api('/api/settings/email/test', { method: 'POST', body: { to: document.getElementById('test-email-address').value } }); closeModal(); showToast('Test email sent'); }
        catch (error) { showToast(error.message, 'error'); }
      });
    },
  });
}

function bindAISettings() {
  document.getElementById('save-ai')?.addEventListener('click', async () => {
    try {
      await api('/api/settings/anthropic', { method: 'PUT', body: { apiKey: document.getElementById('anthropic-key').value || undefined, model: document.getElementById('anthropic-model').value } });
      await api('/api/settings/openai', { method: 'PUT', body: { apiKey: document.getElementById('openai-key').value || undefined, model: document.getElementById('openai-model').value } });
      const zoomSaved = await api('/api/settings/zoom', { method: 'PUT', body: {
        clientId: document.getElementById('zoom-client-id').value.trim(),
        clientSecret: document.getElementById('zoom-client-secret').value.trim() || undefined,
        enabled: document.getElementById('zoom-enabled').checked,
        hostEmail: document.getElementById('zoom-host-email').value.trim(),
      } });
      // The sidebar item reads Live classroom or Studio by this, so it follows the switch at once.
      state.liveRoom = Boolean(zoomSaved.configured && zoomSaved.enabled);
      if (document.getElementById('zoomapi-account-id')) {
        await api('/api/settings/zoomapi', { method: 'PUT', body: {
          accountId: document.getElementById('zoomapi-account-id').value.trim(),
          clientId: document.getElementById('zoomapi-client-id').value.trim(),
          clientSecret: document.getElementById('zoomapi-client-secret').value.trim() || undefined,
          webhookSecret: document.getElementById('zoomapi-webhook-secret').value.trim() || undefined,
        } });
      }
      if (document.getElementById('bunny-library-id')) {
        await api('/api/settings/bunny', { method: 'PUT', body: {
          libraryId: document.getElementById('bunny-library-id').value.trim(),
          apiKey: document.getElementById('bunny-api-key').value.trim() || undefined,
          tokenKey: document.getElementById('bunny-token-key').value.trim() || undefined,
        } });
      }
      await api('/api/settings/speech', { method: 'PUT', body: {
        azureKey: document.getElementById('azure-key').value.trim() || undefined,
        azureRegion: document.getElementById('azure-region').value.trim() || undefined,
        abairKey: document.getElementById('abair-key').value.trim() || undefined,
      } });
      const drafting = await api('/api/settings/drafting', { method: 'PUT', body: {
        corrections: document.getElementById('drafting-corrections').checked,
        generalFeedback: document.getElementById('drafting-general').checked,
        checkins: document.getElementById('drafting-checkins').checked,
        board: document.getElementById('drafting-board').checked,
      } });
      // The review drawer and the board read this, so it follows the save at once.
      state.drafting = drafting;
      await api('/api/settings/prompts', { method: 'PUT', body: { correctionPrompt: document.getElementById('correction-prompt').value, generalFeedbackPrompt: document.getElementById('general-prompt').value, checkinNotes: document.getElementById('checkin-notes').value, communityNotes: document.getElementById('community-notes').value } });
      await api('/api/settings/dictation', { method: 'PUT', body: {
        transcribeModel: document.getElementById('dictation-transcribe-model').value,
        cleanupModel: document.getElementById('dictation-cleanup-model').value,
        language: document.getElementById('dictation-language').value,
        dictionary: document.getElementById('dictation-dictionary').value.split('\n').map((line) => line.trim()).filter(Boolean),
        cleanupPrompt: document.getElementById('voice-cleanup-prompt').value,
        lightPrompt: document.getElementById('voice-light-prompt').value,
      } });
      showToast('Drafting configuration saved'); await renderAdmin();
    } catch (error) { showToast(error.message, 'error'); }
  });
  document.getElementById('test-zoom')?.addEventListener('click', async (event) => {
    const button = event.currentTarget; const out = document.getElementById('zoom-test-result');
    button.disabled = true; out.textContent = 'Asking Zoom';
    try {
      const result = await api('/api/settings/zoom/test', { method: 'POST', body: {} });
      out.innerHTML = `<span class="${result.sdk.ok ? 'ok' : 'error'}">${escapeHtml(result.sdk.message)}</span><br><span class="${result.api.ok ? 'ok' : 'error'}">${escapeHtml(result.api.message)}</span>`;
    } catch (error) { out.textContent = error.message; }
    button.disabled = false;
  });
  document.getElementById('test-zoomapi')?.addEventListener('click', async (event) => {
    const button = event.currentTarget; const out = document.getElementById('zoomapi-test-result');
    button.disabled = true; out.textContent = 'Asking Zoom';
    try {
      const result = await api('/api/settings/zoom/test', { method: 'POST', body: {} });
      out.innerHTML = `<span class="${result.api.ok ? 'ok' : 'error'}">${escapeHtml(result.api.message)}</span>`;
    } catch (error) { out.textContent = error.message; }
    button.disabled = false;
  });
  document.getElementById('test-bunny')?.addEventListener('click', async (event) => {
    const button = event.currentTarget; const out = document.getElementById('bunny-test-result');
    button.disabled = true; out.textContent = 'Asking Bunny';
    try {
      const result = await api('/api/settings/bunny/test', { method: 'POST', body: {} });
      out.innerHTML = `<span class="${result.ok ? 'ok' : 'error'}">${escapeHtml(result.message)}</span>`;
    } catch (error) { out.textContent = error.message; }
    button.disabled = false;
  });
  document.getElementById('test-speech')?.addEventListener('click', async (event) => {
    const button = event.currentTarget; const out = document.getElementById('speech-test-result');
    button.disabled = true; out.textContent = 'Asking Azure and abair.ie';
    try {
      const result = await api('/api/settings/speech/test', { method: 'POST', body: {} });
      out.innerHTML = `<span class="${result.azure.ok ? 'ok' : 'error'}">${escapeHtml(result.azure.message)}</span><br><span class="${result.abair.ok ? 'ok' : 'error'}">${escapeHtml(result.abair.message)}</span>`;
    } catch (error) { out.textContent = error.message; }
    button.disabled = false;
  });
  /* Drafts a real check-in from an invented student rather than pinging the API,
     because the thing worth testing is whether it sounds like you. */
  document.getElementById('test-anthropic')?.addEventListener('click', async () => {
    try { const result = await api('/api/settings/anthropic/test', { method: 'POST' }); modal({ title: 'Claude connection successful', body: `<div class="feedback-box"><h3>Draft preview</h3><p>${escapeHtml(result.preview).replace(/\n/g, '<br>')}</p></div>`, footer: `<button class="btn primary" data-close-modal>Done</button>` }); }
    catch (error) { showToast(error.message, 'error'); }
  });
}

/* ------------------------------------------------------------------
   Student profile: the record of one student, plus the private notes an
   administrator keeps about them. Students never see any of this.
   ------------------------------------------------------------------ */
async function openStudentProfile(studentId) {
  try {
    const data = await api(`/api/admin/students/${studentId}/profile`);
    state.profile = data;
    renderStudentProfile();
  } catch (error) { showToast(error.message, 'error'); }
}

/* The postal address on the teacher's side of the same record.
   Shown whether or not it has been given, because "not given yet" is the thing
   worth knowing when the envelopes are being written. */
/* The phone number, on the teacher's side of the record.
   ------------------------------------------------------------------
   Editable in place rather than behind a dialog, because it is one short field
   and the commonest thing done to it is correcting a digit. Saved on blur as
   well as on Enter, since somebody who types a number and clicks away has
   plainly finished with it. */
function contactPanel(student) {
  return `
    <div class="section-title">Phone</div>
    <div class="contact-row">
      <input id="student-phone" class="input" type="tel" maxlength="40" autocomplete="off"
             value="${escapeHtml(student.phone || '')}" placeholder="087 123 4567">
      ${student.phone ? `<a class="btn small" href="tel:${escapeHtml(String(student.phone).replace(/[^0-9+]/g, ''))}">Call</a>` : ''}
    </div>
    <p class="muted small">Only the Gaeilgeoir Guides team sees this. Students are not asked for it and never see it.</p>`;
}

async function bindContactPanel(studentId) {
  const box = document.getElementById('student-phone');
  if (!box) return;
  let saved = box.value;
  const save = async () => {
    const phone = box.value.trim();
    if (phone === saved) return;
    try {
      await api(`/api/admin/students/${studentId}`, { method: 'PATCH', body: { phone } });
      saved = phone;
      showToast(phone ? 'Phone saved' : 'Phone cleared');
    } catch (error) {
      box.value = saved;
      showToast(error.message, 'error');
    }
  };
  box.addEventListener('blur', save);
  box.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); box.blur(); }
  });
}

/* Pasting a class worth of numbers in one go.
   ------------------------------------------------------------------
   The list always arrives copied out of a spreadsheet, so the box takes exactly
   that: one student to a line, columns separated by tabs. Matching is on email
   rather than name, because a name is not unique and this very list carried the
   same person twice.

   Nothing is created. A line that matches no student is reported back rather
   than turned into an account, since a typo in a spreadsheet should not become
   a new student. */
function openPhoneImport() {
  modal({
    title: 'Paste phone numbers',
    subtitle: 'One student to a line, copied straight out of a spreadsheet.',
    body: `
      <p class="muted small">Each line needs an email and a number. Anything else on the line, a name for instance, is ignored. Students are matched on their email, so nobody is created and nothing is overwritten except the phone number.</p>
      <div class="form-field">
        <label for="phone-paste">Name, email, phone</label>
        <textarea id="phone-paste" rows="10" placeholder="Holly Donnelly&#9;hollydonnelly116@gmail.com&#9;087 123 4567"></textarea>
      </div>
      <div id="phone-import-result"></div>`,
    footer: '<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="do-phone-import" data-mode="preview">Check the list</button>',
    onOpen() {
      const button = document.getElementById('do-phone-import');
      button.addEventListener('click', async () => {
        const text = document.getElementById('phone-paste').value.trim();
        if (!text) return showToast('Paste the list first.', 'error');
        button.disabled = true;
        try {
          /* Looked at first, written second. The same request with preview on
             answers with what it would do and touches nothing. */
          const preview = button.dataset.mode !== 'apply';
          const result = await api('/api/admin/students/phone-import', { method: 'POST', body: { text, preview } });
          button.dataset.mode = preview && result.updated.length ? 'apply' : 'preview';
          button.textContent = preview && result.updated.length
            ? `Apply: update ${result.updated.length} phone${result.updated.length === 1 ? '' : 's'}`
            : preview ? 'Check the list' : 'Check another list';
          document.getElementById('phone-import-result').innerHTML = `
            <div class="notice ${result.unknown.length ? 'warning' : ''} stack-top">
              <strong>${result.updated.length} number${result.updated.length === 1 ? '' : 's'} ${result.preview ? 'to save' : 'saved'}${result.unchanged?.length ? `, ${result.unchanged.length} already up to date` : ''}.</strong>
              <span>${result.noPhone.length ? `${result.noPhone.length} line${result.noPhone.length === 1 ? '' : 's'} had no number on ${result.noPhone.length === 1 ? 'it' : 'them'}. ` : ''}${result.unknown.length ? `${result.unknown.length} did not match a student.` : 'Everything matched.'}${result.preview && result.updated.length ? ' Nothing is written yet: press Apply.' : ''}</span>
            </div>
            ${result.unknown.length ? `<div class="card table-wrap stack-top"><table class="data-table compact"><thead><tr><th>Line</th><th>Why</th></tr></thead><tbody>
              ${result.unknown.map((row) => `<tr><td>${escapeHtml(row.line.slice(0, 80))}</td><td>${escapeHtml(row.why)}</td></tr>`).join('')}
            </tbody></table></div>` : ''}`;
          button.disabled = false;
          await loadAdmin();
        } catch (error) {
          button.disabled = false;
          showToast(error.message, 'error');
        }
      });
    },
  });
}

function addressPanel(student) {
  const given = Boolean(student.address_line1 && student.address_county && student.eircode);
  const lines = [student.address_line1, student.address_line2,
    student.address_county ? `Co. ${student.address_county}` : '', student.eircode].filter(Boolean);
  return `
    <div class="section-title">Postal address</div>
    ${given
      ? `<div class="address-panel">
           <address>${lines.map((line) => escapeHtml(line)).join('<br>')}</address>
           <small class="muted">Given ${escapeHtml(fmtDate(student.address_updated_at))}</small>
         </div>`
      : '<p class="muted small">Not given yet. The student is asked for it at the top of their screen each time they sign in.</p>'}`;
}

function renderStudentProfile() {
  const { student, notes, stats } = state.profile;
  const attendanceRate = stats?.recorded_weeks ? Math.round((stats.live_weeks / stats.recorded_weeks) * 100) : null;
  openDrawer({
    title: student.name,
    subtitle: `${student.email}${student.classLabel ? ` · ${student.classLabel}` : ''}`,
    body: `
      <div class="detail-grid">
        <div class="detail"><small>Live attendance</small><strong>${attendanceRate === null ? 'No records yet' : `${attendanceRate}% of ${stats.recorded_weeks} weeks`}</strong></div>
        <div class="detail"><small>Check-ins submitted</small><strong>${stats?.checkins_submitted ?? 0}</strong></div>
        <div class="detail"><small>Homework submitted</small><strong>${stats?.homework_submitted ?? 0}</strong></div>
        <div class="detail"><small>Average understanding</small><strong>${stats?.avg_understanding ? `${stats.avg_understanding}/10` : '—'}</strong></div>
        <div class="detail"><small>Average confidence</small><strong>${stats?.avg_confidence ? `${stats.avg_confidence}/10` : '—'}</strong></div>
        <div class="detail"><small>Last login</small><strong>${student.last_login_at ? escapeHtml(fmtDate(student.last_login_at, { time: true })) : 'Never signed in'}</strong></div>
      </div>

      ${contactPanel(student)}
      ${addressPanel(student)}

      ${state.profile.withdrawal ? withdrawalSummary(state.profile.withdrawal) : ''}

      <div class="section-title">Add a note</div>
      <div class="form-field">
        <div class="input-row"><label for="new-note">Private to the Gaeilgeoir Guides team</label>${dictateButton('new-note')}</div>
        <textarea id="new-note" placeholder="A phone call, a reason for an absence, something to follow up on."></textarea>
      </div>
      <div class="note-compose">
        <label class="toggle-row"><span class="toggle"><input id="new-note-pinned" type="checkbox"><span></span></span>Pin to the top</label>
        <button class="btn primary small" id="save-note">Save note</button>
      </div>

      <div class="section-title">Notes${notes.length ? ` (${notes.length})` : ''}</div>
      <div id="note-list">${notes.length ? notes.map(noteCard).join('') : '<div class="empty-state"><h3>No notes yet</h3><p>Anything you log here stays private to your team.</p></div>'}</div>`,
    footer: `<div class="muted small">${svg.lock} Never visible to the student</div><div class="actions"><button class="btn" data-close-drawer>Close</button></div>`,
    onOpen: bindStudentProfile,
  });
}

function withdrawalSummary(row) {
  const rating = (value) => (value ? `${value}/5` : '—');
  return `<div class="withdrawal-card">
    <header><strong>Withdrew from the course</strong><span>${escapeHtml(fmtDate(row.submitted_at, { time: true, weekday: true, dateStyle: 'short' }))}</span></header>
    <p class="withdrawal-reason">${escapeHtml(row.reason)}</p>
    ${row.detail ? `<p>${escapeHtml(row.detail)}</p>` : ''}
    <div class="withdrawal-ratings">
      <span>Overall <strong>${rating(row.overall_rating)}</strong></span>
      <span>Teaching <strong>${rating(row.teaching_rating)}</strong></span>
      <span>Materials <strong>${rating(row.materials_rating)}</strong></span>
      ${row.pace ? `<span>Pace <strong>${escapeHtml(row.pace)}</strong></span>` : ''}
      ${row.would_recommend ? `<span>Would recommend <strong>${escapeHtml(row.would_recommend)}</strong></span>` : ''}
    </div>
    ${row.what_worked ? `<div class="withdrawal-answer"><small>What worked</small><p>${escapeHtml(row.what_worked)}</p></div>` : ''}
    ${row.what_to_improve ? `<div class="withdrawal-answer"><small>What to change</small><p>${escapeHtml(row.what_to_improve)}</p></div>` : ''}
    <div class="muted small">${row.may_contact ? 'Happy to be contacted about these answers.' : 'Did not want to be contacted about these answers.'}</div>
  </div>`;
}

function noteCard(note) {
  return `<article class="note-card ${note.pinned ? 'is-pinned' : ''}" data-note-id="${note.id}">
    <header><span>${escapeHtml(note.author_name || 'Gaeilgeoir Guides')} · ${escapeHtml(fmtDate(note.created_at, { time: true, weekday: true, dateStyle: 'short' }))}${note.pinned ? ' · Pinned' : ''}</span>
      <span class="row-actions"><button class="text-link" data-pin-note="${note.id}">${note.pinned ? 'Unpin' : 'Pin'}</button><button class="text-link" data-delete-note="${note.id}">Delete</button></span>
    </header>
    <p>${escapeHtml(note.body)}</p>
  </article>`;
}

function bindStudentProfile() {
  bindDictation(modalRoot);
  bindContactPanel(state.profile?.student?.id);
  document.getElementById('save-note')?.addEventListener('click', async () => {
    const body = document.getElementById('new-note').value.trim();
    if (!body) return showToast('Write a note first', 'error');
    try {
      const note = await api(`/api/admin/students/${state.profile.student.id}/notes`, {
        method: 'POST',
        body: { body, pinned: document.getElementById('new-note-pinned').checked },
      });
      state.profile.notes.unshift(note);
      state.profile.notes.sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.created_at) - new Date(a.created_at));
      renderStudentProfile();
      showToast('Note saved');
    } catch (error) { showToast(error.message, 'error'); }
  });
  document.querySelectorAll('[data-pin-note]').forEach((button) => button.addEventListener('click', async () => {
    const note = state.profile.notes.find((item) => item.id === button.dataset.pinNote);
    try {
      const updated = await api(`/api/admin/notes/${note.id}`, { method: 'PATCH', body: { pinned: !note.pinned } });
      Object.assign(note, updated);
      state.profile.notes.sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.created_at) - new Date(a.created_at));
      renderStudentProfile();
    } catch (error) { showToast(error.message, 'error'); }
  }));
  document.querySelectorAll('[data-delete-note]').forEach((button) => button.addEventListener('click', async () => {
    if (!await askConfirm({ title: 'Delete this note?', message: 'This cannot be undone.', confirmLabel: 'Delete', danger: true })) return;
    try {
      await api(`/api/admin/notes/${button.dataset.deleteNote}`, { method: 'DELETE' });
      state.profile.notes = state.profile.notes.filter((item) => item.id !== button.dataset.deleteNote);
      renderStudentProfile();
      showToast('Note deleted');
    } catch (error) { showToast(error.message, 'error'); }
  }));
}

/* Review drawer */
function recordForReview(dataset) {
  const t = state.tracker;
  const student = t.students.find((row) => row.id === dataset.studentId);
  const week = t.weeks.find((row) => row.id === dataset.weekId);
  const attendance = t.attendance.find((row) => row.student_id === dataset.studentId && row.week_id === dataset.weekId);
  const checkin = t.checkins.find((row) => row.student_id === dataset.studentId && row.week_id === dataset.weekId);
  const assignment = dataset.assignmentId ? t.assignments.find((row) => row.id === dataset.assignmentId) : null;
  const homework = assignment ? t.homework.find((row) => row.student_id === dataset.studentId && row.assignment_id === assignment.id) : null;
  return { type: dataset.reviewType, student, week, attendance, checkin, assignment, homework };
}

function openReview(dataset) {
  const record = recordForReview(dataset);
  state.reviewMode = 'single';
  state.activeReview = record;
  if (record.type !== 'attendance') {
    state.reviewQueue = buildReviewQueue(record.type, record.week.id, record.assignment?.id);
    state.reviewIndex = Math.max(0, state.reviewQueue.findIndex((item) => item.student.id === record.student.id));
  }
  renderReviewDrawer();
}

/* Everything handed in and not yet returned, oldest week first then by name:
   one queue to work through with the keyboard. Returned items drop out of this
   queue as they are sent, so Next is always the next thing still to do. */
function reviewAllUnmarked() {
  const t = state.tracker;
  if (!t) return;
  const weekStart = new Map(t.weeks.map((w) => [w.id, String(w.week_start)]));
  const name = new Map(t.students.map((s) => [s.id, String(s.name || '').trim().toLowerCase()]));
  const keys = [];
  t.checkins.forEach((c) => { if (c.status === 'submitted') keys.push({ reviewType: 'checkin', studentId: c.student_id, weekId: c.week_id }); });
  t.homework.forEach((h) => {
    if (h.status !== 'submitted') return;
    const a = t.assignments.find((x) => x.id === h.assignment_id);
    if (a?.week_id) keys.push({ reviewType: 'homework', studentId: h.student_id, weekId: a.week_id, assignmentId: a.id });
  });
  keys.sort((x, y) => (weekStart.get(x.weekId) || '').localeCompare(weekStart.get(y.weekId) || '') || (name.get(x.studentId) || '').localeCompare(name.get(y.studentId) || '') || x.reviewType.localeCompare(y.reviewType));
  const queue = keys.map(recordForReview).filter((r) => r.student && r.week && (r.type === 'checkin' ? r.checkin : r.homework));
  if (!queue.length) { showToast('Nothing is waiting to be marked.'); return; }
  state.reviewMode = 'unmarked';
  state.reviewQueue = queue;
  state.reviewIndex = 0;
  state.activeReview = queue[0];
  renderReviewDrawer();
}

function buildReviewQueue(type, weekId, assignmentId) {
  return state.tracker.students.map((student) => recordForReview({ reviewType: type, studentId: student.id, weekId, assignmentId })).filter((record) => type === 'checkin' ? record.checkin?.status !== 'draft' && record.checkin : record.homework?.status !== 'draft' && record.homework);
}

/* Which of the drafts are switched on, for one kind of work. `null` from the
   bootstrap means the server did not say, and is read as on. */
function draftingFor(kind) {
  const drafting = state.drafting;
  if (!drafting) return { on: true, correctionsOnly: false };
  if (kind === 'checkin') return { on: Boolean(drafting.checkins), correctionsOnly: false };
  if (kind === 'board') return { on: Boolean(drafting.board), correctionsOnly: false };
  return {
    on: Boolean(drafting.corrections || drafting.generalFeedback),
    correctionsOnly: Boolean(drafting.corrections && !drafting.generalFeedback),
  };
}

function lifecycle(stateName, kind = 'checkin') {
  const labels = { none: 'No draft', generating: 'Generating', ai_drafted: 'AI drafted', teacher_edited: 'Teacher edited', returned: 'Submitted to student', failed: 'Draft failed' };
  const { on, correctionsOnly } = draftingFor(kind);
  /* With drafting off for this kind of work there is no button to offer and the
     note says so, rather than claiming a draft could not be generated. With
     only the corrections drafted, the note says which half is the teacher's. */
  const noun = kind === 'checkin' ? 'reply' : 'feedback';
  const notes = {
    ai_drafted: correctionsOnly ? 'The Irish corrections are drafted. Check them, then write the general feedback yourself.' : 'Review and edit before sending.',
    failed: on ? `The AI draft could not be generated. Write the ${noun} yourself, or try again.` : `The AI draft could not be generated. Write the ${noun} yourself.`,
    none: on ? 'No AI draft was generated for this submission.' : `Drafting is switched off for ${kind === 'checkin' ? 'check-ins' : 'homework'} under Feedback drafting. Write the ${noun} yourself.`,
  };
  const retryable = on && ['failed', 'none', 'ai_drafted', 'teacher_edited'].includes(stateName);
  const fresh = stateName === 'failed' || stateName === 'none';
  const buttonLabel = correctionsOnly ? (fresh ? 'Draft Irish corrections' : 'Redraft Irish corrections') : (fresh ? 'Generate AI draft' : 'Regenerate draft');
  return `<div class="lifecycle-row">
    <span class="ai-state"><span class="pill ${stateName === 'returned' ? 'green' : stateName === 'failed' ? 'red' : 'orange'}">${escapeHtml(labels[stateName] || stateName)}</span></span>
    ${notes[stateName] ? `<span class="muted small">${escapeHtml(notes[stateName])}</span>` : ''}
    ${retryable ? `<button class="btn small" id="redraft-feedback">${svg.spark} ${buttonLabel}</button>` : ''}
  </div>`;
}

/* The AI draft can fail (OpenAI down, key rotated). Rather than leaving the
   teacher to start from nothing, offer a retry that overwrites the draft. */
async function redraftFeedback() {
  const record = state.activeReview;
  const isCheckin = record.type === 'checkin';
  const row = isCheckin ? record.checkin : record.homework;
  const button = document.getElementById('redraft-feedback');
  if (!row || !button) return;
  const existing = isCheckin
    ? document.getElementById('checkin-feedback')?.value.trim()
    : [document.getElementById('homework-corrections')?.value.trim(), document.getElementById('homework-general')?.value.trim()].filter(Boolean).join('');
  if (existing && !await askConfirm({ title: 'Replace what is written?', message: 'A fresh AI draft overwrites the text currently in the box.', confirmLabel: 'Generate a new draft' })) return;
  button.disabled = true;
  button.textContent = 'Generating…';
  try {
    const updated = await api(`/api/admin/${isCheckin ? 'checkins' : 'homework'}/${row.id}/redraft`, { method: 'POST' });
    Object.assign(row, updated);
    renderReviewDrawer();
    showToast('AI draft ready to review');
  } catch (error) {
    showToast(error.message, 'error');
    button.disabled = false;
    button.textContent = isCheckin || !draftingFor('homework').correctionsOnly ? 'Generate AI draft' : 'Draft Irish corrections';
  }
}

function renderReviewDrawer() {
  const record = state.activeReview;
  const nav = record.type === 'attendance' ? '' : `<div class="review-nav"><button class="btn small" id="review-prev" ${state.reviewIndex <= 0 ? 'disabled' : ''}>← Previous</button><span class="small muted">${state.reviewIndex + 1} of ${state.reviewQueue.length}</span><button class="btn small" id="review-next" ${state.reviewIndex >= state.reviewQueue.length - 1 ? 'disabled' : ''}>Next →</button><span class="kbd-hint" title="Arrow keys move through the queue (hold ⌘ or Ctrl from inside a text box). Enter sends from the text box; ⌘ Enter sends from anywhere."><span class="kbd">←</span><span class="kbd">→</span> move <span class="kbd">⌘</span><span class="kbd">Enter</span> send</span></div>`;
  let body = '', actions = '';
  if (record.type === 'attendance') {
    const current = record.attendance?.status || 'unknown';
    const source = record.attendance?.source === 'csv' ? 'Imported from a CSV upload' : record.attendance ? 'Set by hand' : 'Nothing recorded yet';
    body = `<div class="detail-grid">
        <div class="detail"><small>Student</small><strong>${escapeHtml(record.student.name)}</strong></div>
        <div class="detail"><small>Source</small><strong>${escapeHtml(source)}</strong></div>
      </div>
      <div class="stack-top">
        <div class="form-field"><label for="attendance-status">Attendance status</label><select id="attendance-status">
          <option value="live" ${current === 'live' ? 'selected' : ''}>Attended live</option>
          <option value="partial" ${current === 'partial' ? 'selected' : ''}>Partially attended</option>
          <option value="recording" ${current === 'recording' ? 'selected' : ''}>Watched the recording</option>
          <option value="missed" ${current === 'missed' ? 'selected' : ''}>Did not attend</option>
          <option value="unknown" ${current === 'unknown' ? 'selected' : ''}>Not recorded</option>
        </select><div class="muted small">Only "attended live" shows as green on the tracker. Watching the recording does not count as live attendance.</div></div>
        <div class="form-field"><label for="attendance-minutes">Minutes attended</label><input id="attendance-minutes" type="number" min="0" max="1440" value="${Number(record.attendance?.minutes || 0)}"></div>
        <div class="form-field"><label for="attendance-notes">Internal notes</label><textarea id="attendance-notes" placeholder="Only you can see this.">${escapeHtml(record.attendance?.notes || '')}</textarea></div>
      </div>`;
    actions = `<button class="btn" data-close-drawer>Close</button><button class="btn primary" id="save-attendance-record">Save attendance</button>`;
  } else if (record.type === 'checkin') {
    const row = record.checkin;
    if (!row || row.status === 'draft') {
      body = `${missingWorkPanel(record, 'checkin')}`;
      actions = `<button class="btn" data-close-drawer>Close</button><button class="btn primary" id="nudge-student">${svg.mail} Send a reminder</button>`;
    } else {
      const answers = row.answers || {};
      body = `<div class="detail-grid"><div class="detail"><small>Understanding</small><strong>${answers.understanding || '—'}/10</strong></div><div class="detail"><small>Confidence</small><strong>${answers.confidence || '—'}/10</strong></div><div class="detail"><small>Reviewed material</small><strong>${escapeHtml(answers.reviewed || '—')}</strong></div><div class="detail"><small>Status</small><strong>${row.status === 'returned' ? 'Returned' : 'Submitted'}</strong></div></div>
        <div class="section-title">Weekly win</div><div class="answer-box">${escapeHtml(answers.weeklyWin || 'No weekly win submitted.')}</div>
        <div class="section-title">Support requested</div><div class="answer-box">${escapeHtml(answers.support || 'No support requested.')}</div>
        ${lifecycle(row.feedback_state, 'checkin')}
        <div class="form-field"><div class="input-row"><label for="checkin-feedback">Teacher response</label>${formatBar('checkin-feedback')}${dictateButton('checkin-feedback')}</div><textarea id="checkin-feedback">${escapeHtml(row.teacher_feedback || row.ai_feedback || '')}</textarea><div class="muted small">Enter submits. Shift + Enter adds a new line.</div></div>
        ${voiceNoteBlock(record)}`;
      actions = `<button class="btn" id="save-checkin-draft">Save draft</button><button class="btn primary" id="return-checkin">${row.status === 'returned' ? 'Update submitted reply' : 'Submit reply'}</button>`;
    }
  } else {
    const row = record.homework;
    if (!row || row.status === 'draft') {
      body = `${missingWorkPanel(record, 'homework')}`;
      actions = `<button class="btn" data-close-drawer>Close</button><button class="btn primary" id="nudge-student">${svg.mail} Send a reminder</button>`;
    } else {
      const answers = Array.isArray(row.answers) ? row.answers : [];
      body = `<div class="detail-grid"><div class="detail"><small>Assignment</small><strong>${escapeHtml(record.assignment.title)}</strong></div><div class="detail"><small>Questions answered</small><strong>${answers.filter((answer) => String(answer).trim()).length}/${record.assignment.questions.length}</strong></div></div>
        ${record.assignment.questions.map((question, index) => `<div class="section-title">Question ${index + 1}</div><div class="answer-box"><strong>${escapeHtml(question.prompt)}</strong><br><br>${escapeHtml(answers[index] || 'No answer submitted.')}</div>${markRow(record, row, index)}`).join('')}
        ${markSummary(record, row)}
        ${submittedFilesBlock(row.files)}
        ${lifecycle(row.feedback_state, 'homework')}
        <div class="form-field"><div class="input-row"><label for="homework-corrections">1. Irish corrections</label>${formatBar('homework-corrections')}${dictateButton('homework-corrections', 'light')}</div><textarea class="corrections" id="homework-corrections">${escapeHtml(row.teacher_corrections || row.ai_corrections || '')}</textarea><div class="muted small">If there are no genuine errors, this should say “No Irish corrections needed.” Dictation here only adds punctuation, so your Irish is never rewritten.</div>
        <details class="corr-preview" id="corr-preview"><summary>How the student will see these corrections</summary><div id="corr-preview-body">${correctionsHtml(row.teacher_corrections || row.ai_corrections || '', true)}</div></details></div>
        <div class="form-field"><div class="input-row"><label for="homework-general">2. General feedback</label>${formatBar('homework-general')}${dictateButton('homework-general')}</div><textarea id="homework-general">${escapeHtml(row.teacher_general_feedback || row.ai_general_feedback || '')}</textarea><div class="muted small">Enter submits. Shift + Enter adds a new line.</div></div>
        ${voiceNoteBlock(record)}`;
      actions = `<button class="btn" id="save-homework-draft">Save draft</button><button class="btn primary" id="return-homework">${row.status === 'returned' ? 'Update submitted feedback' : 'Submit feedback'}</button>`;
    }
  }
  openDrawer({
    title: `${record.student.name} · ${record.type === 'checkin' ? 'Weekly check-in' : record.type === 'homework' ? 'Homework' : 'Attendance'}`,
    subtitle: `${fmtWeek(record.week.week_start)} · ${state.tracker.class.label}`,
    body, footer: `<div>${nav}</div><div class="actions">${actions}</div>`,
    onOpen: bindReviewDrawer,
  });
}

/* What you see when you click a cell with nothing in it. The point of this screen
   is not the absent feedback, it is deciding whether to chase the student. */
function missingWorkPanel(record, type) {
  const isCheckin = type === 'checkin';
  const deadline = isCheckin ? record.week.checkin_due_at : (record.assignment.reopened_until || record.assignment.deadline_at);
  const closed = isCheckin
    ? record.week.checkin_hard_deadline !== false && Date.now() > new Date(deadline).getTime()
    : assignmentClosed(record.assignment);
  const draft = isCheckin ? record.checkin : record.homework;
  const off = isCheckin && record.week.checkin_enabled === false;

  return `<div class="detail-grid">
      <div class="detail"><small>${isCheckin ? 'Week' : 'Assignment'}</small><strong>${escapeHtml(isCheckin ? `Week of ${fmtWeek(record.week.week_start)}` : record.assignment.title)}</strong></div>
      <div class="detail"><small>${closed ? 'Closed' : 'Due'}</small><strong>${escapeHtml(fmtDate(deadline, { time: true, weekday: true, dateStyle: 'short' }))}</strong></div>
    </div>
    <div class="missing-panel ${off ? '' : closed ? 'is-closed' : 'is-open'}">
      <span class="status-icon ${off ? 'grey' : closed ? 'red' : 'grey'}">${svg[off ? 'talk' : closed ? 'x' : (isCheckin ? 'talk' : 'book')]}</span>
      <div>
        <strong>${off ? 'No check-in was set for this week' : closed ? 'The deadline passed with nothing submitted' : 'Nothing submitted yet'}</strong>
        <span>${off
          ? 'This week was switched off, so nothing was expected.'
          : draft
            ? `${escapeHtml(record.student.name.split(' ')[0])} started it and saved a draft, but has not sent it.`
            : `${escapeHtml(record.student.name.split(' ')[0])} has not opened it yet.`}
          ${off ? '' : ' Feedback stays blank until something is submitted, and no AI draft is generated.'}</span>
      </div>
    </div>
    <p class="muted small" id="nudge-history"></p>`;
}

async function openNudgeModal() {
  const record = state.activeReview;
  const isCheckin = record.type === 'checkin';
  const settings = state.settings?.nudge ? state.settings : await api('/api/settings').catch(() => null);
  const nudge = settings?.nudge || {};
  const first = record.student.name.split(' ')[0];
  const itemTitle = isCheckin ? `Week of ${fmtWeek(record.week.week_start)}` : record.assignment.title;
  const deadline = fmtDate(isCheckin ? record.week.checkin_due_at : (record.assignment.reopened_until || record.assignment.deadline_at), { time: true, weekday: true, dateStyle: 'short' });
  const fill = (template) => String(template || '')
    .replace(/\{\{\s*first_name\s*\}\}/g, first)
    .replace(/\{\{\s*item_title\s*\}\}/g, itemTitle)
    .replace(/\{\{\s*deadline\s*\}\}/g, deadline)
    .replace(/\{\{\s*link\s*\}\}/g, location.origin);

  const subject = fill(isCheckin ? nudge.checkinSubject : nudge.homeworkSubject) || `A quick nudge about ${itemTitle}`;
  const body = fill(isCheckin ? nudge.checkinBody : nudge.homeworkBody) || `Hi ${first},\n\n${itemTitle} has not come in yet. You can pick it up at ${location.origin}.`;

  modal({
    title: `Remind ${escapeHtml(first)}`,
    subtitle: `${record.student.email} · ${itemTitle}`,
    body: `<div class="form-field"><label for="nudge-subject">Subject</label><input id="nudge-subject" value="${escapeHtml(subject)}"></div>
      <div class="form-field"><div class="input-row"><label for="nudge-body">Message</label>${dictateButton('nudge-body')}</div><textarea id="nudge-body" class="tall">${escapeHtml(body)}</textarea></div>
      <p class="muted small">Edit anything before it goes. The wording you start from is on the Email reminders screen.</p>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="send-nudge">Send to ${escapeHtml(first)}</button>`,
    onOpen() {
      bindDictation(modalRoot);
      document.getElementById('send-nudge').addEventListener('click', async (event) => {
        const button = event.currentTarget;
        button.disabled = true; button.textContent = 'Sending…';
        try {
          const result = await api('/api/admin/nudge', {
            method: 'POST',
            body: {
              studentId: record.student.id,
              type: record.type,
              weekId: isCheckin ? record.week.id : undefined,
              assignmentId: isCheckin ? undefined : record.assignment.id,
              subject: document.getElementById('nudge-subject').value,
              body: document.getElementById('nudge-body').value,
            },
          });
          closeModal();
          showToast(result.status === 'simulated'
            ? 'Email is in test mode, so nothing was actually delivered'
            : `Reminder sent to ${result.to}`, result.status === 'simulated' ? 'error' : '');
          loadNudgeHistory();
        } catch (error) {
          showToast(error.message, 'error');
          button.disabled = false; button.textContent = `Send to ${first}`;
        }
      });
    },
  });
}

/** Shows when this student was last chased about this exact thing. */
async function loadNudgeHistory() {
  const target = document.getElementById('nudge-history');
  const record = state.activeReview;
  if (!target || !record) return;
  const isCheckin = record.type === 'checkin';
  const params = new URLSearchParams({ studentId: record.student.id, type: record.type });
  if (isCheckin) params.set('weekId', record.week.id); else params.set('assignmentId', record.assignment.id);
  try {
    const { lastSentAt } = await api(`/api/admin/nudge/history?${params}`);
    target.textContent = lastSentAt
      ? `Last reminded ${fmtDate(lastSentAt, { time: true, weekday: true, dateStyle: 'short' })}.`
      : 'No reminder sent about this yet.';
  } catch { target.textContent = ''; }
}

/* What the student handed up, and the text that was read out of it — which is
   what the corrections were actually generated from, so it is worth seeing. */
function submittedFilesBlock(files) {
  if (!files?.length) return '';
  return `<div class="section-title">Uploaded work</div>
    ${files.map((file) => `<div class="submitted-file">
      <div class="submitted-file-head">
        <a class="btn small" href="/api/media/homework-file/${file.id}" target="_blank" rel="noopener">${svg.book} ${escapeHtml(file.fileName)}</a>
        <span class="muted small">${escapeHtml(fmtBytes(file.sizeBytes))}${file.extractionState === 'done' ? '' : file.extractionState === 'failed' ? ' · could not be read automatically' : ' · not read'}</span>
      </div>
      ${file.extractedText ? `<details class="extracted"><summary>What was read from it</summary><div class="answer-box">${escapeHtml(file.extractedText)}</div></details>` : ''}
    </div>`).join('')}`;
}

function bindReviewDrawer() {
  document.getElementById('review-prev')?.addEventListener('click', () => navigateReview(-1));
  document.getElementById('review-next')?.addEventListener('click', () => navigateReview(1));
  document.getElementById('save-checkin-draft')?.addEventListener('click', saveCheckinFeedback);
  document.getElementById('return-checkin')?.addEventListener('click', () => submitReview('checkin'));
  document.getElementById('save-homework-draft')?.addEventListener('click', saveHomeworkFeedback);
  document.getElementById('return-homework')?.addEventListener('click', () => submitReview('homework'));
  document.getElementById('save-attendance-record')?.addEventListener('click', saveManualAttendance);
  document.getElementById('redraft-feedback')?.addEventListener('click', redraftFeedback);
  document.getElementById('nudge-student')?.addEventListener('click', openNudgeModal);
  if (document.getElementById('nudge-history')) loadNudgeHistory();
  bindDictation(modalRoot);
  bindVoiceNote();
  bindFormatBars(modalRoot);
  const corrBox = document.getElementById('homework-corrections');
  const corrPreview = document.getElementById('corr-preview-body');
  if (corrBox && corrPreview) corrBox.addEventListener('input', () => { corrPreview.innerHTML = correctionsHtml(corrBox.value, true); });
  const inputs = [document.getElementById('checkin-feedback'), document.getElementById('homework-corrections'), document.getElementById('homework-general')].filter(Boolean);
  inputs.forEach((input) => input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submitReview(state.activeReview.type); }
  }));
}

/* Registered once for the life of the page. An earlier version re-armed a
   one-shot listener from inside the handler, so the first keystroke inside a
   textarea consumed it and arrow-key navigation stopped working for the rest of
   the review session. */
function reviewKeyHandler(event) {
  if (!document.querySelector('.drawer.open') || !state.activeReview || state.activeReview.type === 'attendance') return;
  const mod = event.metaKey || event.ctrlKey;
  /* ⌘Enter sends from anywhere, even mid-sentence. */
  if (mod && event.key === 'Enter') { event.preventDefault(); submitReview(state.activeReview.type); return; }
  /* Arrows move through the queue; with ⌘ they work from inside a text box too. */
  if (!mod && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  if (event.key === 'ArrowLeft') { event.preventDefault(); navigateReview(-1); }
  if (event.key === 'ArrowRight') { event.preventDefault(); navigateReview(1); }
}
document.addEventListener('keydown', reviewKeyHandler);

function navigateReview(direction) {
  const next = state.reviewIndex + direction;
  if (next < 0 || next >= state.reviewQueue.length) return;
  state.reviewIndex = next; state.activeReview = state.reviewQueue[next]; renderReviewDrawer();
}

async function saveManualAttendance() {
  try {
    const row = await api(`/api/admin/attendance/${state.activeReview.week.id}/${state.activeReview.student.id}`, {
      method: 'PUT',
      body: {
        status: document.getElementById('attendance-status').value,
        minutes: Number(document.getElementById('attendance-minutes').value) || 0,
        notes: document.getElementById('attendance-notes').value,
      },
    });
    const index = state.tracker.attendance.findIndex((item) => item.student_id === row.student_id && item.week_id === row.week_id);
    if (index >= 0) state.tracker.attendance[index] = row; else state.tracker.attendance.push(row);
    closeModal(); await renderAdmin(); showToast('Attendance updated');
  } catch (error) { showToast(error.message, 'error'); }
}

async function saveCheckinFeedback() {
  try {
    const row = await api(`/api/admin/checkins/${state.activeReview.checkin.id}/feedback-draft`, { method: 'PATCH', body: { feedback: document.getElementById('checkin-feedback').value } });
    Object.assign(state.activeReview.checkin, row); showToast('Reply draft saved');
  } catch (error) { showToast(error.message, 'error'); }
}

async function saveHomeworkFeedback() {
  try {
    const row = await api(`/api/admin/homework/${state.activeReview.homework.id}/feedback-draft`, { method: 'PATCH', body: { corrections: document.getElementById('homework-corrections').value, generalFeedback: document.getElementById('homework-general').value } });
    Object.assign(state.activeReview.homework, row); showToast('Feedback draft saved');
  } catch (error) { showToast(error.message, 'error'); }
}

/* The machine's mark on one question, for the teacher to agree with or not.
   ------------------------------------------------------------------
   Shown under the answer it belongs to rather than in a table of its own, so
   the mark is read beside the thing it was given for. The number is an input,
   not a label: a mark that cannot be changed is not a review, and the whole
   point is that the student receives the teacher's judgement rather than the
   model's. */
function markRow(record, row, index) {
  if (record.assignment.kind !== 'listening') return '';
  const marks = Array.isArray(row.teacher_marks) ? row.teacher_marks
    : Array.isArray(row.ai_marks) ? row.ai_marks : [];
  const mark = marks.find((item) => Number(item.position) === index) || marks[index];
  if (!mark) return '';
  return `<div class="mark-row" data-mark="${index}">
    <label>Marks <input type="number" min="0" step="1" max="${Number(mark.available) || 0}" value="${Number(mark.awarded) || 0}" data-mark-awarded="${index}"> of ${Number(mark.available) || 0}</label>
    <span class="muted small">${escapeHtml(mark.note || '')}</span>
  </div>`;
}

function markSummary(record, row) {
  if (record.assignment.kind !== 'listening') return '';
  const score = row.teacher_score ?? row.ai_score;
  const max = row.teacher_max ?? row.ai_max;
  if (score === null || score === undefined) {
    return '<div class="mark-summary is-none">This was not marked automatically. Mark it yourself and it will go out with your feedback.</div>';
  }
  const dialect = row.listening_dialect ? DIALECT_LABELS[row.listening_dialect] || row.listening_dialect : null;
  return `<div class="mark-summary">
    <strong id="mark-total">${score} out of ${max}</strong>
    <span class="muted small">Marked automatically when it was submitted${dialect ? `, listened in ${escapeHtml(dialect)}` : ''}${row.listening_plays ? `, played ${row.listening_plays} time${row.listening_plays === 1 ? '' : 's'}` : ''}.
    The student sees nothing until you submit your feedback.</span>
  </div>`;
}

/** The marks as they stand on screen, which is what gets returned. */
function marksFromScreen() {
  const record = state.activeReview;
  if (!record || record.assignment?.kind !== 'listening') return undefined;
  const row = record.homework;
  const source = Array.isArray(row?.teacher_marks) ? row.teacher_marks
    : Array.isArray(row?.ai_marks) ? row.ai_marks : [];
  const inputs = [...document.querySelectorAll('[data-mark-awarded]')];
  if (!inputs.length) return undefined;
  return inputs.map((input) => {
    const index = Number(input.dataset.markAwarded);
    const mark = source.find((item) => Number(item.position) === index) || source[index] || {};
    return {
      position: index,
      awarded: Number(input.value) || 0,
      available: Number(mark.available) || 0,
      note: mark.note || '',
    };
  });
}

async function submitReview(type) {
  try {
    if (type === 'checkin') {
      const feedback = document.getElementById('checkin-feedback').value.trim();
      const hasVoiceNote = Boolean(state.activeReview.checkin.voice_note);
      if (!feedback && !hasVoiceNote) throw new Error('Write a reply or record a voice note first.');
      const row = await api(`/api/admin/checkins/${state.activeReview.checkin.id}/return`, { method: 'POST', body: { feedback } });
      Object.assign(state.activeReview.checkin, row);
    } else {
      const corrections = document.getElementById('homework-corrections').value.trim();
      const generalFeedback = document.getElementById('homework-general').value.trim();
      const hasVoiceNote = Boolean(state.activeReview.homework.voice_note);
      // Either section is a complete reply on its own now that only the
      // corrections are drafted; the server applies the same rule.
      if (!corrections && !generalFeedback && !hasVoiceNote) throw new Error('Write some feedback, or record a voice note, before returning this homework.');
      const row = await api(`/api/admin/homework/${state.activeReview.homework.id}/return`, { method: 'POST', body: { corrections, generalFeedback, marks: marksFromScreen() } });
      Object.assign(state.activeReview.homework, row);
    }
    showToast('Feedback submitted to student');
    const current = state.reviewIndex;
    const remaining = state.reviewQueue.filter((_, index) => index !== current);

    /* Repaint the tracker straight away so the cell you just replied to turns
       green. This used to wait until the review queue emptied, which meant
       working through a batch left every finished cell still showing orange. */
    await renderAdmin();

    // renderAdmin replaced the tracker data, so the queue is re-resolved against
    // the new rows rather than left pointing at the old ones.
    state.reviewQueue = remaining
      .map((item) => recordForReview({
        reviewType: item.type,
        studentId: item.student.id,
        weekId: item.week.id,
        assignmentId: item.assignment?.id,
      }))
      .filter((item) => (item.type === 'checkin' ? item.checkin : item.homework))
      // the unmarked queue is only what is still waiting: a returned item leaves it
      .filter((item) => state.reviewMode !== 'unmarked' || (item.type === 'checkin' ? item.checkin : item.homework).status === 'submitted');

    if (state.reviewQueue.length) {
      state.reviewIndex = Math.min(current, state.reviewQueue.length - 1);
      state.activeReview = state.reviewQueue[state.reviewIndex];
      renderReviewDrawer();
    } else {
      closeModal();
    }
  } catch (error) { showToast(error.message, 'error'); }
}

/* Student */
function studentNav() {
  const notifications = state.studentData?.notifications || 0;
  return `<div class="nav-label">My course</div><nav class="nav">
    ${studentNavButton('calendar', svg.calendar, 'Calendar')}
    ${studentNavButton('tracker', svg.grid, 'Weekly tracker', notifications)}
    ${studentNavButton('courses', svg.cap, 'Courses')}
    ${state.studentData?.sraith ? studentNavButton('sraith', svg.pictures, 'Sraith Pictiúr') : ''}
    ${state.studentData?.mockOral ? studentNavButton('mockoral', svg.mic, 'Mock oral') : ''}
    ${state.studentData?.liveClassroom ? `<button class="nav-button ${state.view === 'live' ? 'active' : ''}" data-student-view="live"><span class="nav-icon">${svg.video}</span>Live class${state.studentData?.nextClass?.live || state.studentData?.liveNow ? '<span class="live-dot" title="Your class is on now"></span>' : ''}</button>` : ''}
    ${/* A class set up without a board never shows Community at all. */
      state.studentData?.hasCommunity
        ? studentNavButton('community', svg.board, 'Community', state.studentData?.communityUnread || 0)
        : ''}
    ${studentNavButton('private', svg.lock, 'Private message')}
  </nav>`;
}

function studentNavButton(view, icon, label, badge = 0) {
  return `<button class="nav-button ${state.view === view ? 'active' : ''}" data-student-view="${view}"><span class="nav-icon">${icon}</span>${label}${badge ? `<span class="nav-badge">${badge}</span>` : ''}</button>`;
}

async function loadStudent() {
  state.studentData = await api('/api/student/bootstrap');
  mountLiveFrame();
  state.view ||= 'calendar';
  renderStudent();
  watchForStaleStudent();
}

/* A tab left open overnight, or a second device, showed yesterday's list:
   homework handed in on the phone still read "To do" on the laptop, and the
   badge did not budge. Coming back to the tab after a while asks again. */
let studentLoadedAt = Date.now(), staleWatch = false;
function watchForStaleStudent() {
  studentLoadedAt = Date.now();
  if (staleWatch) return;
  staleWatch = true;
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || !state.studentData || Date.now() - studentLoadedAt < 60 * 1000) return;
    if (document.querySelector('.modal-open, .modal')) return; // never under somebody's feet mid-form
    try {
      state.studentData = await api('/api/student/bootstrap');
      studentLoadedAt = Date.now();
      renderStudent();
    } catch { /* the next visit will */ }
  });
}

const STUDENT_TITLES = { tracker: 'Weekly tracker', community: 'Community', courses: 'Courses', calendar: 'Calendar', private: 'Private message', live: 'Live class', sraith: 'Sraith Pictiúr', mockoral: 'Mock oral' };

/* The one thing we need from a student that the course itself does not produce.
   ------------------------------------------------------------------
   A bar rather than a dialog on arrival. Something has to be posted to these
   students, so the address has to be asked for, but it is not what they came to
   the portal to do — putting it in front of the screen they wanted would be
   holding the course hostage to an admin task. It sits above the page, it is
   obvious, and it goes for good the moment it is answered.

   Only for students, and only when it has not been given. Anything else is a
   permanent strip of clutter at the top of every screen. */
function taskBar() {
  if (isAdmin() || !state.studentData?.addressNeeded) return '';
  return `<button class="task-bar" id="address-task">
    <span class="task-bar-icon">${svg.note || ''}</span>
    <span class="task-bar-copy">
      <strong>Enter your address &amp; Eircode</strong>
      <small>So we can post things out to you. It takes a moment.</small>
    </span>
    <span class="task-bar-go">Click here</span>
  </button>`;
}

/* The counties, so the list is the same one the server will accept. A free text
   box here would produce "Co Galway", "galway" and "Gaillimh" in the same
   column of the same spreadsheet. */
const COUNTIES = ['Antrim', 'Armagh', 'Carlow', 'Cavan', 'Clare', 'Cork', 'Derry', 'Donegal',
  'Down', 'Dublin', 'Fermanagh', 'Galway', 'Kerry', 'Kildare', 'Kilkenny', 'Laois', 'Leitrim',
  'Limerick', 'Longford', 'Louth', 'Mayo', 'Meath', 'Monaghan', 'Offaly', 'Roscommon', 'Sligo',
  'Tipperary', 'Tyrone', 'Waterford', 'Westmeath', 'Wexford', 'Wicklow'];

async function openAddressModal() {
  let current = {};
  try { current = await api('/api/student/address'); } catch { current = {}; }

  modal({
    title: 'Your address',
    subtitle: 'So we can post things out to you.',
    body: `
      <form id="address-form">
        <div class="form-field">
          <label for="address-line1">Address line 1</label>
          <input id="address-line1" name="line1" required maxlength="200" autocomplete="address-line1"
                 value="${escapeHtml(current.address_line1 || '')}" placeholder="12 Ard na Gréine">
        </div>
        <div class="form-field">
          <label for="address-line2">Address line 2 <span class="muted">(optional)</span></label>
          <input id="address-line2" name="line2" maxlength="200" autocomplete="address-line2"
                 value="${escapeHtml(current.address_line2 || '')}" placeholder="Ballinfoyle">
        </div>
        <div class="address-pair">
          <div class="form-field">
            <label for="address-county">County</label>
            <select id="address-county" name="county" required>
              <option value="">Choose your county</option>
              ${COUNTIES.map((county) => `<option value="${county}" ${current.address_county === county ? 'selected' : ''}>${county}</option>`).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="address-eircode">Eircode</label>
            <input id="address-eircode" name="eircode" required maxlength="10" autocomplete="postal-code"
                   value="${escapeHtml(current.eircode || '')}" placeholder="A65 F4E2">
          </div>
        </div>
        <p class="muted small">You can look your Eircode up at <a href="https://finder.eircode.ie" target="_blank" rel="noopener">finder.eircode.ie</a>.</p>
      </form>`,
    footer: '<button class="btn" data-close-modal>Not now</button><button class="btn primary" id="save-address">Save address</button>',
    onOpen() {
      const form = document.getElementById('address-form');
      const button = document.getElementById('save-address');
      const save = async () => {
        const body = {
          line1: form.line1.value.trim(),
          line2: form.line2.value.trim(),
          county: form.county.value,
          eircode: form.eircode.value.trim(),
        };
        if (!body.line1 || !body.county || !body.eircode) {
          return showToast('Fill in your address, county and Eircode.', 'error');
        }
        button.disabled = true;
        try {
          await api('/api/student/address', { method: 'PUT', body });
          closeModal();
          /* The bar is drawn from this, so it has to be true before the screen is
             drawn again, or the bar comes back for somebody who just answered it. */
          if (state.studentData) state.studentData.addressNeeded = false;
          renderStudent();
          showToast('Thank you, that is saved');
        } catch (error) {
          button.disabled = false;
          showToast(error.message, 'error');
        }
      };
      button.addEventListener('click', save);
      form.addEventListener('submit', (event) => { event.preventDefault(); save(); });
    },
  });
}

function renderStudent() {
  let content = '';
  if (!state.studentData.class && state.view !== 'account') {
    content = `${studentHeader()}<div class="empty-state"><h3>You are not in a class yet</h3><p>Your account is active but has not been added to a class group. Contact Gaeilgeoir Guides and they will add you.</p></div>`;
  } else if (state.view === 'tracker') content = studentTrackerView();
  else if (state.view === 'courses') content = state.course ? coursePage() : coursesView();
  else if (state.view === 'private') content = privateMessageView();
  else if (state.view === 'live') content = liveRoomView();
  else if (state.view === 'sraith' && state.studentData?.sraith) content = sraithView();
  else if (state.view === 'mockoral') content = mockOralView();
  else if (state.view === 'community') {
    // Reachable by a stale hash after a class loses its board.
    if (state.studentData?.hasCommunity) content = studentCommunityView();
    else { state.view = 'calendar'; content = studentCalendarView(); }
  }
  else content = studentCalendarView();
  shell({ nav: studentNav(), content, title: STUDENT_TITLES[state.view] || 'Calendar', roleLabel: 'Student', notificationCount: state.studentData.notifications });
  bindStudentView();
  placeLiveFrame();
  if (state.view === 'courses') bindCourse();
  if (state.view === 'sraith') bindSraith(); else srStop();
  if (state.view === 'mockoral') bindMockOralStudent();
  if (state.view === 'private') {
    mountChatWidget();
    document.getElementById('private-to-board')?.addEventListener('click', () => {
      state.view = 'community';
      renderStudent();
    });
  } else {
    unmountChatWidget();
  }
}

/* The class link, shown where a student already goes on the evening of a class.
   It appears twelve hours out and stays until the session is over, so the button
   is there when it is wanted and gone the rest of the week — a permanent Join
   button is one more thing on the screen that is usually wrong. */
/**
 * The hour, as somebody would say it.
 *
 * "7pm" rather than "19:00", and "7.30pm" rather than "19:30". A student
 * checking when class is does not want a timetable, and IST means nothing to
 * most people reading it — "Irish" is what the abbreviation was standing in for.
 */
function plainHour(value, timeZone = classTimezone()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(value)).map((part) => [part.type, part.value]));
  const hour24 = Number(parts.hour) % 24;
  const minute = Number(parts.minute);
  const hour = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const suffix = hour24 < 12 ? 'am' : 'pm';
  return minute ? `${hour}.${String(minute).padStart(2, '0')}${suffix}` : `${hour}${suffix}`;
}

/**
 * The passcode out of whatever was typed into the note field.
 *
 * The field has always been free text and people write "Passcode 4821" into it,
 * so labelling it would otherwise read "Passcode: Passcode 4821". Anything that
 * is not a passcode at all is left exactly as written.
 */
function passcodeOnly(note) {
  const text = String(note || '').trim();
  /* Anywhere in the line, not only at the start. A class note is usually written
     as a sentence, "7pm Irish · Passcode: 975967", and anchoring to the start
     meant the whole sentence was printed under the heading Passcode.

     The code itself stops at the next separator, so anything written after it
     does not get dragged in. */
  const match = /pass\s*code\s*[:\-]?\s*([^\s·|,;]+)/i.exec(text);
  return match ? match[1].trim() : text;
}

/* "Starts in 1 hours" was showing for the whole hour before every class, which
   is the hour the banner matters most. */
function hoursOrMinutes(minutes) {
  if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.round(minutes / 60);
  return `in ${hours} hour${hours === 1 ? '' : 's'}`;
}

function nextClassBanner() {
  const next = state.studentData?.nextClass;
  const thisWeek = state.studentData?.thisWeek;

  /* A week that is not the usual thing says so first. The banner below names the
     next live class, which is right — but a week replaced by a recording would
     otherwise pass in silence, and a student would find out only by nobody
     turning up. */
  const notice = thisWeek && thisWeek.kind !== 'moved'
    ? `<section class="week-notice is-${escapeHtml(thisWeek.kind)}">
        <span class="week-notice-icon">${thisWeek.kind === 'recorded' ? svg.play || svg.video : svg.calendar}</span>
        <div>
          <strong>${thisWeek.kind === 'recorded' ? 'This week is pre-recorded' : 'No class this week'}</strong>
          <span>${escapeHtml(thisWeek.reason || (thisWeek.kind === 'recorded'
            ? 'Watch the recording in Courses whenever it suits you. There is no live class.'
            : 'The class is not meeting this week. Your check-in and homework are unaffected.'))}</span>
        </div>
      </section>`
    : '';

  if (!next) return notice;
  const when = next.live
    ? 'Happening now'
    : next.soon
      ? `Starts ${hoursOrMinutes(next.minutesAway)}`
      : `Next class ${fmtDate(next.startsAt, { weekday: true, time: true, dateStyle: 'short' })}`;
  // The button is there whenever there is a link at all — somebody checking on a
  // Sunday to find the room should not be told to come back tomorrow. What the
  // hours change is the urgency of the wording above it.
  if (!next.joinUrl && !next.live && !next.soon) return notice;
  return `${notice}<section class="class-banner ${next.live ? 'is-live' : ''}">
    <span class="class-banner-icon">${svg.video}</span>
    <div class="class-banner-copy">
      <strong>${escapeHtml(when)}</strong>
      <span>${escapeHtml(next.live || next.soon ? fmtDate(next.startsAt, { weekday: true, time: true, dateStyle: 'short' }) : fmtDate(next.startsAt, { dateStyle: 'medium' }))} · ${escapeHtml(plainHour(next.startsAt, next.timezone))} Irish${next.note ? ` · Passcode: ${escapeHtml(passcodeOnly(next.note))}` : ''}${next.movedFrom ? ' · moved from its usual day' : ''}</span>
    </div>
    ${state.studentData?.liveReady
      ? `<button class="btn primary" id="join-live-classroom">${next.live || state.studentData?.liveNow ? 'Join now' : 'Join live classroom'}</button>`
      : next.joinUrl
        ? `<a class="btn primary" href="${escapeHtml(next.joinUrl)}" target="_blank" rel="noopener noreferrer">${next.live ? 'Join now' : 'Join class'}</a>`
        : '<span class="muted small">No link yet</span>'}
  </section>`;
}

const STUDENT_PAGE = {
  calendar: { title: 'Calendar', line: 'Your classes, your deadlines, and the feedback that comes back.' },
  tracker: { title: 'Weekly tracker', line: 'Every week of the course at a glance.' },
  courses: { title: 'Courses', line: 'Class recordings, with the notes that go with them.' },
  community: { title: 'Community', line: 'Ask a question, or answer somebody else.' },
  private: { title: 'Private message', line: 'For anything you would rather not put on the board.' },
  live: { title: 'Live class', line: 'Your class plays here, with each phrase to practise as it comes up.' },
  sraith: { title: 'Sraith Pictiúr', line: '' },
  mockoral: { title: 'Mock oral', line: 'A 20 minute practice oral with an examiner.' },
};

/* The live room, inside the portal. The room is its own page (it carries
   Zoom's SDK and the mic), shown here in a frame that is allowed the camera,
   the microphone and full screen. */
function liveRoomView() {
  const copy = STUDENT_PAGE.live;
  return `<header class="sh"><div><h1>${copy.title}</h1><p>${copy.line}</p></div>
    ${state.studentData?.class ? `<span class="sh-class">${escapeHtml(state.studentData.class.label)}</span>` : ''}</header>
  <div class="live-embed slot" id="live-slot"></div>`;
}

/* The room's frame is made once, when the student's portal loads, and kept
   outside the shell (which is redrawn on every view) hidden until the Live
   class view is on screen, where it is laid over the slot above. The reason
   is sound: a browser lets a page play audio only after a tap on it, or on a
   same-origin page that was already holding it when the tap came. A frame
   made at the moment the Live class tab is pressed has missed that tap and
   Zoom's audio stays silent until the student taps again; this one was
   there for it, so the class is heard with nothing pressed. The frame does
   nothing at all until it is shown. */
let liveFrameRoot = null;
function mountLiveFrame() {
  if (liveFrameRoot || !state.studentData?.liveClassroom) return;
  liveFrameRoot = document.createElement('div');
  liveFrameRoot.className = 'live-root';
  liveFrameRoot.hidden = true;
  liveFrameRoot.innerHTML = `<iframe src="${liveUrl('/live/room.html?embed=1&wait=1')}" title="Live class"
    allow="camera; microphone; autoplay; fullscreen; display-capture; speaker-selection" allowfullscreen></iframe>`;
  document.body.appendChild(liveFrameRoot);
  /* Full screen is the room's own button; the frame around it is ours to
     grow, so the room says and the portal makes the frame the whole window. */
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.source !== 'gglive' || e.data.type !== 'fullscreen') return;
    liveFrameRoot.classList.toggle('full', Boolean(e.data.on));
    document.body.classList.toggle('live-full', Boolean(e.data.on));
    if (!e.data.on) placeLiveFrame();
  });
  const place = () => placeLiveFrame();
  window.addEventListener('resize', place);
  document.addEventListener('scroll', place, true);
}
let liveSlotWatch = null;
function placeLiveFrame() {
  if (!liveFrameRoot) return;
  if (liveFrameRoot.classList.contains('full')) {
    if (state.view === 'live') return;
    // The view moved on under a full-screen room: the frame shrinks back and the room is told to follow.
    liveFrameRoot.classList.remove('full'); document.body.classList.remove('live-full');
    liveFrameRoot.querySelector('iframe')?.contentWindow?.postMessage({ source: 'gg-portal', type: 'unfull' }, location.origin);
  }
  const slot = state.view === 'live' ? document.getElementById('live-slot') : null;
  if (!slot) { liveFrameRoot.hidden = true; return; }
  const r = slot.getBoundingClientRect();
  Object.assign(liveFrameRoot.style, { top: `${Math.round(r.top)}px`, left: `${Math.round(r.left)}px`, width: `${Math.round(r.width)}px`, height: `${Math.round(r.height)}px` });
  if (liveFrameRoot.hidden) {
    liveFrameRoot.hidden = false;
    liveFrameRoot.querySelector('iframe')?.contentWindow?.postMessage({ source: 'gg-portal', type: 'show' }, location.origin);
  }
  if (!liveSlotWatch && window.ResizeObserver) { liveSlotWatch = new ResizeObserver(() => placeLiveFrame()); }
  try { liveSlotWatch?.disconnect(); liveSlotWatch?.observe(slot); } catch { /* fine */ }
}

/* A page title, not a greeting.
   ------------------------------------------------------------------
   The panel that used to sit here said hello on every screen and took a third
   of a phone before anything useful. A person who signs in knows their own
   name; what they do not know is which screen they are on. */
function studentHeader() {
  const copy = STUDENT_PAGE[state.view] || STUDENT_PAGE.calendar;
  return `<header class="sh">
    <div>
      <h1>${escapeHtml(copy.title)}</h1>
      ${copy.line ? `<p>${escapeHtml(copy.line)}</p>` : ''}
    </div>
    ${state.studentData?.class ? `<span class="sh-class">${escapeHtml(state.studentData.class.label)}</span>` : ''}
  </header>
  ${nextClassBanner()}`;
}

/**
 * How much this student has handed in.
 *
 * Worked out on the server and sent with the bootstrap, because the milestone
 * rule belongs in one place — three screens call this and all three should agree
 * about whether ten pieces of work have been handed in.
 *
 * It was being called as a function that had never been written, so every caller
 * threw: the goal strip vanished, and the celebration after handing work in
 * never appeared at all. What looked like a rough transition was the screen
 * failing silently on its way to being drawn.
 */
function studentProgress() {
  return state.studentData?.progress
    || { checkins: 0, homework: 0, total: 0, next: null, toNext: 0, towards: 0, justHit: null };
}

function studentGoals() {
  const progress = studentProgress();
  if (!progress.total) return '';
  const chip = (value, label) => `<div class="goal"><strong>${value}</strong><span>${escapeHtml(label)}</span></div>`;
  return `<section class="goal-strip">
    ${chip(progress.checkins, progress.checkins === 1 ? 'check-in done' : 'check-ins done')}
    ${chip(progress.homework, progress.homework === 1 ? 'homework done' : 'homework done')}
  </section>`;
}

/* Replaces the flat "thank you" that used to follow a submission. */
function celebrationScreen({ title, line, progress, milestone, alreadyCelebrated = false }) {
  // The confetti may have been fired the instant the work was accepted, rather
  // than after the page caught up. Firing it twice looks like a glitch.
  if (!alreadyCelebrated) celebrate({ big: Boolean(milestone) });
  const milestoneLine = milestone
    ? `<div class="celebrate-milestone">That is <strong>${milestone}</strong> pieces of work handed in. Sin obair mhaith.</div>`
    : '';
  modal({
    title: '',
    body: `<div class="celebrate">
      <div class="celebrate-tick"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l8 8 15-16"/></svg></div>
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(line)}</p>
      ${milestoneLine}
    </div>`,
    footer: '<button class="btn primary" data-close-modal>Back to my deadlines</button>',
  });
}

function studentMaps() {
  const assignmentsByWeek = new Map();
  state.studentData.assignments.forEach((assignment) => {
    if (!assignment.week_id) return;
    assignmentsByWeek.set(assignment.week_id, [...(assignmentsByWeek.get(assignment.week_id) || []), assignment]);
  });
  return {
    attendance: new Map(state.studentData.attendance.map((row) => [row.week_id, row])),
    checkins: new Map(state.studentData.checkins.map((row) => [row.week_id, row])),
    homework: new Map(state.studentData.homework.map((row) => [row.assignment_id, row])),
    assignmentsByWeek,
  };
}

const itemRef = (item) => (item.type === 'checkin' ? item.week?.id : item.assignment?.id) || '';

/* A hard deadline that has gone cannot be met, so leaving it in the list is a
   reminder to do something impossible. Clearing it changes this student's list
   and nothing else: the tracker still records the miss, and the teacher still
   sees it. */
function isDismissed(item) {
  const ref = itemRef(item);
  return (state.studentData?.dismissals || []).some((row) => row.kind === item.type && row.refId === ref);
}

async function dismissDeadline(kind, refId, title) {
  try {
    await api('/api/student/dismissals', { method: 'POST', body: { kind, refId } });
  } catch (error) { return showToast(error.message, 'error'); }
  state.studentData.dismissals = [...(state.studentData.dismissals || []), { kind, refId }];
  renderStudent();
  showToast(`Cleared. ${title} is still recorded in your tracker.`, '', {
    label: 'Undo',
    async action() {
      try { await api(`/api/student/dismissals/${kind}/${refId}`, { method: 'DELETE' }); }
      catch (error) { return showToast(error.message, 'error'); }
      state.studentData.dismissals = (state.studentData.dismissals || [])
        .filter((row) => !(row.kind === kind && row.refId === refId));
      renderStudent();
    },
  });
}

function studentCalendarView() {
  const maps = studentMaps();
  const items = [];
  state.studentData.weeks.forEach((week) => {
    /* Not gated on the window being open. A check-in that closed on Sunday with
       nothing in it is exactly the thing a student needs to see, and one that
       has not opened yet is what they are planning around. */
    if (week.checkin_enabled) {
      const checkin = maps.checkins.get(week.id);
      items.push({ type: 'checkin', title: `Week of ${fmtWeek(week.week_start)} check-in`, due: week.checkin_due_at, status: checkinState(checkin, week), week, checkin, submitted: Boolean(checkin && checkin.status !== 'draft') });
    }
  });
  state.studentData.assignments.forEach((assignment) => {
    const submission = maps.homework.get(assignment.id);
    items.push({ type: 'homework', title: assignment.title, due: assignment.reopened_until || assignment.deadline_at, status: homeworkState(submission, assignment), assignment, submission, submitted: Boolean(submission && submission.status !== 'draft') });
  });

  // Anything already handed in disappears from this list entirely — it is not work
  // to do. What is left splits by whether the deadline has gone. Work that had
  // already closed when this student joined the class was never theirs to do,
  // so it is not theirs to have missed either: a student starting in week six
  // used to open the portal to five missed check-ins and two missed homeworks.
  const joinedAt = state.studentData.enrolledAt ? new Date(state.studentData.enrolledAt).getTime() : 0;
  const outstanding = items.filter((item) => !item.submitted && !(item.status.tone === 'red' && joinedAt && new Date(item.due).getTime() < joinedAt));
  const upcoming = outstanding.filter((item) => item.status.tone !== 'red').sort((a, b) => new Date(a.due) - new Date(b.due));
  const overdue = outstanding
    .filter((item) => item.status.tone === 'red' && !isDismissed(item))
    .sort((a, b) => new Date(b.due) - new Date(a.due));

  const card = (item) => `<article class="deadline-card ${item.status.tone}">
    ${item.status.tone === 'red' ? `<button class="deadline-dismiss" data-dismiss="${item.type}" data-ref="${itemRef(item)}" title="Clear this from your list" aria-label="Clear ${escapeHtml(item.title)} from your list">&times;</button>` : ''}
    <small>${escapeHtml(fmtDate(item.due, { time: true, weekday: true, dateStyle: 'short' }))}</small>
    <strong>${escapeHtml(item.title)}</strong>
    <p>${escapeHtml(item.status.hint || item.status.label)}</p>
    <button class="btn ${item.status.tone === 'red' ? '' : 'primary'} small" data-open-student-item="${item.type}" data-week-id="${item.week?.id || ''}" data-assignment-id="${item.assignment?.id || ''}">${item.status.tone === 'red' ? 'View' : 'Open'}</button>
  </article>`;

  return `${studentHeader()}${studentTabs('calendar')}${checkinWindowNote()}
    <div class="student-layout"><section class="card calendar">${calendarHtml()}</section>
    <div class="deadline-column">
      ${overdue.length ? `<aside class="card overdue-card">
        <div class="card-header"><div><h2>Overdue</h2><p>${overdue.length} deadline${overdue.length === 1 ? '' : 's'} passed without a submission.</p></div><span class="pill red">${overdue.length}</span></div>
        <div class="card-body deadline-list">${overdue.map(card).join('')}</div>
      </aside>` : ''}
      <aside class="card"><div class="card-header"><div><h2>Upcoming work</h2><p>Still to do. Times in ${escapeHtml(classTimezone())}.</p></div></div>
      <div class="card-body deadline-list">${upcoming.slice(0, 6).map(card).join('') || '<div class="empty-state"><h3>Nothing due</h3><p>You are fully up to date.</p></div>'}</div></aside>
    </div></div>`;
}

/** Calendar day for an instant, read in the class timezone rather than the viewer's. */
function zonedDateParts(value, timeZone = classTimezone()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(value)).map((part) => [part.type, part.value]));
  return { year: Number(parts.year), month: Number(parts.month) - 1, day: Number(parts.day) };
}

/** Calendar events carry their status colour, and the month can be paged. */
function calendarHtml() {
  const cursor = state.calendarMonth ? new Date(state.calendarMonth) : new Date();
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const first = new Date(year, month, 1), days = new Date(year, month + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const today = zonedDateParts(new Date());
  const isToday = (day) => today.year === year && today.month === month && today.day === day;
  const maps = studentMaps();
  const events = new Map();
  const add = (dateValue, html) => {
    // A Sunday 20:00 Dublin deadline must land on Sunday for everyone, including
    // a student reading this from another timezone.
    const when = zonedDateParts(dateValue);
    if (when.year !== year || when.month !== month) return;
    events.set(when.day, [...(events.get(when.day) || []), html]);
  };
  state.studentData.weeks.forEach((week) => {
    if (!week.checkin_enabled) return;
    const checkin = maps.checkins.get(week.id);
    const status = checkinState(checkin, week);
    const label = checkin?.status === 'returned' ? 'Check-in feedback'
      : status.tone === 'red' ? 'Check-in missed'
        : 'Check-in';
    add(week.checkin_due_at, `<button class="calendar-event ${status.tone}" title="${escapeHtml(status.hint)}" data-open-student-item="checkin" data-week-id="${week.id}">${escapeHtml(label)}</button>`);
  });
  state.studentData.assignments.forEach((assignment) => {
    const submission = maps.homework.get(assignment.id);
    const status = homeworkState(submission, assignment);
    /* Homework has always stayed on the calendar after its deadline. What it did
       not do was say why it had gone red. */
    const label = submission?.status === 'returned' ? 'Homework feedback'
      : status.tone === 'red' ? `${assignment.title} (missed)`
        : assignment.title;
    add(assignment.reopened_until || assignment.deadline_at, `<button class="calendar-event ${status.tone}" title="${escapeHtml(status.hint)}" data-open-student-item="homework" data-assignment-id="${assignment.id}">${escapeHtml(label)}</button>`);
  });

  /* The classes themselves. A calendar that shows only what is due leaves out
     the thing the week is actually built around, and a student checking when
     they next have class had to look somewhere else for it. */
  (state.studentData.classDates || []).forEach((sitting) => {
    const label = {
      running: 'Class',
      recorded: 'Pre-recorded',
      moved: 'Class (moved)',
      skipped: 'No class',
      extra: sitting.label || 'Extra class',
    }[sitting.kind] || 'Class';
    const time = new Date(sitting.at).toLocaleTimeString('en-IE', {
      hour: '2-digit', minute: '2-digit', timeZone: classTimezone(),
    });
    add(sitting.at, `<button class="calendar-event is-class is-${escapeHtml(sitting.kind)}"
      title="${escapeHtml(`${label} · ${time}`)}"
      data-open-class="${escapeHtml(sitting.onDate)}" data-class-kind="${escapeHtml(sitting.kind)}"
      data-class-at="${escapeHtml(sitting.at)}">${escapeHtml(label)}</button>`);
  });
  /* The mock oral, on the day it happens. Booked, it is the student's own time
     and opens the page where they can see it or cancel it. Not booked yet, it
     marks each day they can still pick a time on. */
  const oral = state.studentData.mockOral;
  (oral?.bookings || []).forEach((booking) => {
    const when = zonedDateParts(booking.startsAt, 'Europe/Dublin');
    if (when.year !== year || when.month !== month) return;
    events.set(when.day, [`<button class="calendar-event is-oral booked" data-student-view="mockoral"
      title="${escapeHtml(`Mock ${booking.number}: ${moTime(booking.startsAt)} with Examiner ${booking.examiner}. Open it to see the details or cancel.`)}">Mock ${booking.number} ${moTime(booking.startsAt)}</button>`,
      ...(events.get(when.day) || [])]);
  });
  (oral?.days || []).forEach((date) => {
    const [onYear, onMonth, onDay] = String(date).split('-').map(Number);
    if (onYear !== year || onMonth - 1 !== month) return;
    // Straight to that day on the booking page, not to whichever day comes first.
    events.set(onDay, [`<a class="calendar-event is-oral" href="/mock-oral?day=${escapeHtml(date)}"
      title="Mock oral day. Booking is open, pick the time that suits you.">Book Mock ${oral.numbers?.[date] || 'oral'}</a>`,
      ...(events.get(onDay) || [])]);
  });
  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push('<div class="calendar-day is-empty"></div>');
  for (let day = 1; day <= days; day += 1) {
    cells.push(`<div class="calendar-day ${isToday(day) ? 'is-today' : ''}"><div class="calendar-number">${day}</div>${(events.get(day) || []).join('')}</div>`);
  }
  /* A calendar with no class dates at all is a class that has not been given a
     day, a time or a term, not a student who has nothing on. Saying so turns a
     blank month into something the teacher can fix. */
  const noSittings = !(state.studentData.classDates || []).length;

  return `<div class="calendar-head">
      <h2>${new Intl.DateTimeFormat('en-IE', { month: 'long', year: 'numeric' }).format(first)}</h2>
      <div class="calendar-nav"><button class="btn small" data-calendar-step="-1" aria-label="Previous month">←</button><button class="btn small" data-calendar-step="0">Today</button><button class="btn small" data-calendar-step="1" aria-label="Next month">→</button></div>
    </div>
    <div class="calendar-grid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day) => `<div class="calendar-name">${day}</div>`).join('')}${cells.join('')}</div>
    ${noSittings ? '<p class="win-note">No class dates are set for this group yet, so none are shown here. Your deadlines are unaffected.</p>' : ''}`;
}

/* The student tracker is a grid of week cards rather than one very wide table row.
   Each card holds up to three actions that always keep the same shape, so nothing
   overflows on a phone and the newest week is the one you land on. */
function studentTrackerView() {
  const maps = studentMaps();
  const weeks = [...state.studentData.weeks].reverse();
  if (!weeks.length) {
    return `${studentHeader()}${studentTabs('tracker')}<div class="empty-state"><h3>Your tracker is empty</h3><p>Weeks appear here once your class has started. Check back after your first session.</p></div>`;
  }
  const currentWeekId = state.studentData.weeks.at(-1)?.id;
  const cards = weeks.map((week) => {
    const checkin = maps.checkins.get(week.id);
    const assignments = maps.assignmentsByWeek.get(week.id) || [];
    const isCurrent = week.id === currentWeekId;
    const actions = [{
      state: attendanceState(maps.attendance.get(week.id)),
      name: 'Attendance',
      disabled: true,
      attributes: '',
    }];
    /* The tile stays once the check-in has opened, closed or not: a
       submitted or returned check-in, and its unread dot, has to be
       reachable from the tracker the badge points at. Only a check-in that
       is switched off, or has not opened yet, has no tile. */
    const released = week.checkin_enabled !== false && week.checkin_release_at && Date.now() >= new Date(week.checkin_release_at).getTime();
    if (released || checkin) {
      const unread = checkin?.status === 'returned' && !checkin.feedback_read_at;
      actions.push({ state: { ...checkinState(checkin, week), unread }, name: 'Check-in', unread, attributes: `data-open-student-item="checkin" data-week-id="${week.id}"` });
    }
    if (assignments.length) {
      assignments.forEach((assignment) => {
        const homework = maps.homework.get(assignment.id);
        const unread = homework?.status === 'returned' && !homework.feedback_read_at;
        actions.push({ state: { ...homeworkState(homework, assignment), unread }, name: assignments.length > 1 ? assignment.title : 'Homework', unread, attributes: `data-open-student-item="homework" data-assignment-id="${assignment.id}"` });
      });
    }
    /* A week with no homework shows no homework tile. It used to carry a greyed
       "None set" one, on the reasoning that an absent tile looked like a week
       that had not loaded. In practice it was a tile on every quiet week saying
       there was nothing to do, which is what the empty space already says. The
       row sizes itself from the number of tiles, so what is left closes up. */
    const needsAction = actions.some((action) => action.unread || action.state.tone === 'grey');
    return `<article class="week-card ${needsAction ? 'is-open' : ''} ${isCurrent ? 'is-current' : ''}">
      <header class="week-card-head">
        <div><strong>Week of ${fmtWeek(week.week_start)}${isCurrent ? '<span class="week-now">This week</span>' : ''}</strong><span>Check-in due ${escapeHtml(fmtDate(week.checkin_due_at, { time: true, weekday: true, dateStyle: 'short' }))}</span></div>
      </header>
      <div class="week-card-actions" style="--cols:${actions.length}">
        ${actions.map((action) => `<button class="wk-action ${action.unread ? 'has-news' : ''}" ${action.disabled ? 'disabled' : action.attributes} aria-label="${escapeHtml(`${action.name}: ${action.state.hint || action.state.label}`)}">
          ${statusIcon(action.state)}<span class="wk-name">${escapeHtml(action.name)}</span>
        </button>`).join('')}
      </div>
      ${released || checkin || week.checkin_enabled === false ? '' : `<p class="week-card-note">Your check-in opens ${escapeHtml(fmtDate(week.checkin_release_at, { time: true, weekday: true, dateStyle: 'short' }))}.</p>`}
    </article>`;
  }).join('');
  return `${studentHeader()}${studentTabs('tracker')}
    <section class="card student-tracker">
      <div class="week-card-grid">${cards}</div>
      ${trackerLegend('student')}
    </section>`;
}

/* When check-ins open and close. Small, and on the screen where somebody is
   already looking at deadlines, because "why can I not do last week's" is the
   question it exists to answer. */
function checkinWindowNote() {
  return `<p class="win-note">Check-ins open <strong>Friday at 10am</strong> and close <strong>Sunday at 11:55pm</strong> Irish time. They cannot be completed after that.</p>`;
}

/* What is happening on one class date.
   ------------------------------------------------------------------
   Clicking a class on the calendar should answer the question that made
   somebody click it: is it on, when, and how do I get in. All of that is
   already in hand from the bootstrap, so this opens instantly rather than
   asking the server for something it has already sent. */
function openClassInfo(date, kind) {
  const sittings = (state.studentData?.classDates || []).filter((row) => row.onDate === date);
  const sitting = sittings.find((row) => row.kind === kind) || sittings[0];
  if (!sitting) return;

  const klass = state.studentData?.class;
  const zone = classTimezone();
  const at = new Date(sitting.at);
  const when = at.toLocaleString('en-IE', {
    weekday: 'long', day: 'numeric', month: 'long',
    hour: '2-digit', minute: '2-digit', timeZone: zone,
  });
  const usual = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-IE', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  });

  /* The link is only offered where there is a class to join. Showing one beside
     "no class this week" is an invitation to sit in an empty room. */
  const next = state.studentData?.nextClass;
  const sameSitting = next && Math.abs(new Date(next.startsAt) - at) < 60000;
  const joinUrl = sitting.kind === 'extra'
    ? (sitting.joinUrl || next?.joinUrl || null)
    : (['running', 'moved'].includes(sitting.kind) ? (sameSitting ? next?.joinUrl : klass?.join_url) : null);

  const said = {
    running: ['Class as usual', `Your weekly class, at the time it always runs. Times shown in ${zone}.`],
    moved: ['This class has moved', `It was due on ${usual} and is running at the time above instead.`],
    recorded: ['Pre-recorded this week', 'There is no live class. The recording is in Courses whenever it suits you.'],
    skipped: ['No class this week', 'The class is not meeting. Your check-in and homework are unaffected.'],
    extra: [sitting.label || 'Extra class', 'An additional session on top of the weekly class.'],
  }[sitting.kind] || ['Class', ''];

  modal({
    title: said[0],
    subtitle: sitting.kind === 'skipped' ? usual : when,
    body: `<div class="class-info">
      <p>${escapeHtml(sitting.reason || said[1])}</p>
      ${sitting.kind === 'skipped' ? '' : `<dl class="class-info-rows">
        <div><dt>When</dt><dd>${escapeHtml(when)}</dd></div>
        <div><dt>Timezone</dt><dd>${escapeHtml(zone)}</dd></div>
        ${sitting.minutes ? `<div><dt>Length</dt><dd>${sitting.minutes} minutes</dd></div>` : ''}
        ${klass?.join_note && joinUrl && !state.studentData?.liveReady ? `<div><dt>Passcode</dt><dd>${escapeHtml(passcodeOnly(klass.join_note))}</dd></div>` : ''}
      </dl>`}
    </div>`,
    footer: `<button class="btn" data-close-modal>Close</button>
      ${sitting.kind === 'recorded'
        ? '<button class="btn primary" id="class-info-courses">Go to Courses</button>'
        : state.studentData?.liveReady && sitting.kind !== 'skipped'
          ? '<button class="btn primary" id="class-info-live">Go to Live class</button>'
          : joinUrl
            ? `<a class="btn primary" href="${escapeHtml(joinUrl)}" target="_blank" rel="noopener noreferrer">Join class</a>`
            : ''}`,
    onOpen() {
      /* The class plays inside the portal now, so the door is the Live class
         section rather than a Zoom link that opens somewhere else. */
      document.getElementById('class-info-live')?.addEventListener('click', () => {
        closeModal();
        showStudentView('live');
      });
      document.getElementById('class-info-courses')?.addEventListener('click', () => {
        closeModal();
        state.view = 'courses';
        renderStudent();
      });
    },
  });
}

/* The private line, and an argument for not using it.
   ------------------------------------------------------------------
   The point of this screen is mostly to send people back to the board. A
   question asked privately is answered once; the same question on the board is
   answered once and read by twenty people, several of whom were about to ask it.
   So the case for the community is made first and made honestly — it is faster
   for the student too, because other students answer — and the private line is
   offered underneath for the things that genuinely are private. */
function privateMessageView() {
  const hasBoard = state.studentData?.hasCommunity;
  return `${studentHeader()}
    <div class="private-page">
      ${hasBoard ? `<section class="card private-first">
        <h2>Try the community first</h2>
        <p>Nearly every question about the course is one somebody else in the class
          is also sitting with. Posting it on the board means it gets answered once
          and read by everyone, and you will usually hear back faster, because your
          classmates answer too, not just us.</p>
        <p class="private-nudge">If you are about to ask something another student
          could learn from, please put it on the board.</p>
        <button class="btn primary" id="private-to-board">Go to the community</button>
      </section>` : ''}

      <section class="card private-chat">
        <h2>Something private?</h2>
        <p>Use the chat at the bottom of this page for anything personal: your own
          circumstances, something you would rather not put in front of the class,
          or anything to do with your account or payment. It comes straight to us
          and nobody else sees it.</p>
        <p class="private-wait"><strong>Please allow up to 48 hours for a reply.</strong></p>
      </section>
    </div>`;
}

/* The widget belongs to this screen and nowhere else.
   ------------------------------------------------------------------
   It is a third-party script, and a third-party script can read whatever is on
   the page it is running on. This is the one screen with nothing on it — no
   submissions, no feedback, no other student's name — so it is loaded when the
   screen opens and taken away again when it closes, rather than sitting on every
   page of the portal for the whole session. */
const CHAT_WIDGET_ID = '6a97b99f783fa37794030a49';

function mountChatWidget() {
  if (document.getElementById('gg-chat-widget')) return;
  const script = document.createElement('script');
  script.id = 'gg-chat-widget';
  script.src = 'https://widgets.leadconnectorhq.com/loader.js';
  script.dataset.resourcesUrl = 'https://widgets.leadconnectorhq.com/chat-widget/loader.js';
  script.dataset.widgetId = CHAT_WIDGET_ID;
  document.body.append(script);
}

function unmountChatWidget() {
  document.getElementById('gg-chat-widget')?.remove();
  /* The loader draws its own furniture outside our markup, so removing the
     script alone leaves the bubble floating over every other screen. */
  document.querySelectorAll('[id^="lc_text-widget"], [class*="lc_text-widget"], chat-widget')
    .forEach((node) => node.remove());
}

function studentTabs(active) {
  return `<div class="tabs">
    <div class="tab-group"><button class="tab ${active === 'calendar' ? 'active' : ''}" data-student-view="calendar">Calendar</button><button class="tab ${active === 'tracker' ? 'active' : ''}" data-student-view="tracker">My weekly tracker</button></div>
  </div>`;
}

const WITHDRAWAL_REASONS = [
  'Not enough time alongside work or family',
  'The course was not what I expected',
  'It moved too fast for me',
  'It moved too slowly for me',
  'Cost',
  'Health or personal reasons',
  'I got what I needed and I am finished',
  'Something else',
];

/* The withdrawal form. One page rather than the rolling format used elsewhere:
   somebody leaving should not be walked through eight separate screens. Only the
   first question is required — every other answer is a favour they are doing us. */
function openWithdrawalForm() {
  const scale = (name, label) => `<div class="form-field"><label>${label}</label>
    <div class="rating-row">${[1,2,3,4,5].map((value) => `<button type="button" class="rating" data-rating="${name}" data-value="${value}">${value}</button>`).join('')}
    <span class="muted small">1 poor · 5 excellent</span></div></div>`;

  modal({
    title: 'Course withdrawal form',
    subtitle: 'Only the first question is required.',
    wide: true,
    body: `<div class="withdrawal-form">
      <div class="form-field"><label for="wd-reason">What is the main reason you are leaving?</label>
        <select id="wd-reason">${WITHDRAWAL_REASONS.map((reason) => `<option value="${escapeHtml(reason)}">${escapeHtml(reason)}</option>`).join('')}</select></div>
      <div class="form-field"><label for="wd-detail">Anything you would like to add?</label>
        <textarea id="wd-detail" placeholder="Optional. It stays between you and Gaeilgeoir Guides."></textarea></div>

      <div class="section-title">How was the course?</div>
      ${scale('overall', 'Overall')}
      ${scale('teaching', 'The teaching')}
      ${scale('materials', 'The materials and homework')}

      <div class="form-field"><label for="wd-pace">How was the pace?</label>
        <select id="wd-pace"><option value="">Prefer not to say</option><option>Too slow</option><option>About right</option><option>Too fast</option></select></div>
      <div class="form-field"><label for="wd-worked">What worked well for you?</label><textarea id="wd-worked" placeholder="Optional"></textarea></div>
      <div class="form-field"><label for="wd-improve">What would you change?</label><textarea id="wd-improve" placeholder="Optional"></textarea></div>
      <div class="form-field"><label for="wd-recommend">Would you recommend Gaeilgeoir Guides to someone else?</label>
        <select id="wd-recommend"><option value="">Prefer not to say</option><option>Yes</option><option>Maybe</option><option>No</option></select></div>
      <label class="toggle-row"><span class="toggle"><input id="wd-contact" type="checkbox"><span></span></span>Éamon may contact me about my answers</label>

      <div class="error-banner stack-top">Submitting this ends your place on the course. Reminders and new homework stop, and everything you have already done stays in your account.</div>
    </div>`,
    footer: `<button class="btn" data-close-modal>Cancel</button><button class="btn danger" id="wd-submit">Submit and withdraw</button>`,
    onOpen() {
      const ratings = {};
      modalRoot.querySelectorAll('[data-rating]').forEach((button) => button.addEventListener('click', () => {
        ratings[button.dataset.rating] = Number(button.dataset.value);
        modalRoot.querySelectorAll(`[data-rating="${button.dataset.rating}"]`).forEach((peer) => {
          peer.classList.toggle('selected', Number(peer.dataset.value) <= Number(button.dataset.value));
        });
      }));
      document.getElementById('wd-submit').addEventListener('click', async (event) => {
        /* Held before the confirmation, not after it. currentTarget is nulled
           once the event has finished dispatching, and awaiting the confirm lets
           that happen — so reading it afterwards gave null, and setting
           `disabled` on null threw before the form was ever sent. The button
           went back to its old label and nothing else happened at all, which is
           exactly what a student pressing it would have seen. */
        const button = event.currentTarget;
        if (!await askConfirm({ title: 'Submit the withdrawal form?', message: 'This ends your place on the course. Reminders and new homework stop. Everything you have already done stays in your account.', confirmLabel: 'Submit and withdraw', danger: true })) return;
        button.disabled = true; button.textContent = 'Submitting…';
        try {
          await api('/api/student/withdrawal', { method: 'POST', body: {
            reason: document.getElementById('wd-reason').value,
            detail: document.getElementById('wd-detail').value,
            overallRating: ratings.overall,
            teachingRating: ratings.teaching,
            materialsRating: ratings.materials,
            pace: document.getElementById('wd-pace').value,
            whatWorked: document.getElementById('wd-worked').value,
            whatToImprove: document.getElementById('wd-improve').value,
            wouldRecommend: document.getElementById('wd-recommend').value,
            mayContact: document.getElementById('wd-contact').checked,
          } });
          closeModal();
          state.studentData = await api('/api/student/bootstrap');
          renderStudent();
          modal({
            title: 'Thank you',
            body: '<div class="success-banner">Your withdrawal has been recorded. You will not receive any more reminders, and no further work is expected.</div><p class="muted small">Everything you submitted and every piece of feedback stays in your account. Go raibh míle maith agat, and the best of luck with the Gaeilge.</p>',
            footer: '<button class="btn primary" data-close-modal>Close</button>',
          });
        } catch (error) {
          showToast(error.message, 'error');
          button.disabled = false; button.textContent = 'Submit and withdraw';
        }
      });
    },
  });
}

function bindStudentView() {
  document.querySelectorAll('[data-open-student-item]').forEach((button) => button.addEventListener('click', () => openStudentItem(button.dataset)));
  document.getElementById('join-live-classroom')?.addEventListener('click', () => joinLiveClassroom());
  document.querySelectorAll('[data-go-live]').forEach((button) => button.addEventListener('click', () => showStudentView('live')));
  document.querySelectorAll('[data-open-class]').forEach((button) =>
    button.addEventListener('click', () => openClassInfo(button.dataset.openClass, button.dataset.classKind)));
  document.querySelectorAll('[data-dismiss]').forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    const title = button.closest('.deadline-card')?.querySelector('strong')?.textContent || 'It';
    dismissDeadline(button.dataset.dismiss, button.dataset.ref, title);
  }));
  document.querySelectorAll('[data-calendar-step]').forEach((button) => button.addEventListener('click', () => {
    const step = Number(button.dataset.calendarStep);
    if (!step) {
      state.calendarMonth = null;
    } else {
      const cursor = state.calendarMonth ? new Date(state.calendarMonth) : new Date();
      state.calendarMonth = new Date(cursor.getFullYear(), cursor.getMonth() + step, 1).toISOString();
    }
    renderStudent();
  }));
  document.getElementById('change-password-form')?.addEventListener('submit', async (event) => {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    try { await api('/api/auth/change-password', { method: 'POST', body: { currentPassword: form.get('currentPassword'), newPassword: form.get('newPassword') } }); showToast('Password changed'); event.currentTarget.reset(); }
    catch (error) { showToast(error.message, 'error'); }
  });
  document.getElementById('new-password')?.addEventListener('input', (event) => updatePasswordRules(event.target.value));
  document.getElementById('student-logout')?.addEventListener('click', logout);
  document.getElementById('open-withdrawal')?.addEventListener('click', openWithdrawalForm);
  bindFeed();
}

/* Into the live classroom.
   The portal signs a short-lived hand-off and sends the student across with
   it, so they arrive in the room already known, in their own class. */
/* The live room is a view of the portal like any other. */
function joinLiveClassroom() {
  showStudentView('live');
}

function openStudentItem(dataset) {
  const maps = studentMaps();
  if (dataset.openStudentItem === 'checkin') {
    const week = state.studentData.weeks.find((item) => item.id === dataset.weekId);
    const checkin = maps.checkins.get(week.id);
    if (checkin?.status === 'returned') return showCheckinFeedback(checkin, week);
    if (checkin?.status === 'submitted') return modal({
      title: 'Your check-in',
      subtitle: `Week of ${fmtWeek(week.week_start)}`,
      body: `<div class="success-banner">Submitted. Your teacher will reply here.</div>${submittedCheckinBlock(checkin)}`,
      footer: '<button class="btn primary" data-close-modal>Done</button>',
    });
    /* Both ends of the window are answered here rather than by opening a form
       the server will refuse. A missed check-in stays on the calendar now, so it
       gets clicked, and it has to say something better than nothing. */
    if (week.checkin_release_at && Date.now() < new Date(week.checkin_release_at).getTime()) {
      return showToast(`This check-in opens ${fmtDate(week.checkin_release_at, { weekday: true, time: true, dateStyle: 'short' })}`);
    }
    /* A soft deadline keeps taking check-ins, marked late, which is what the
       server does and what the card says ("Open, late"). Only a hard one closes. */
    if (Date.now() > new Date(week.checkin_due_at).getTime() && week.checkin_hard_deadline !== false) {
      return showToast(`This check-in closed ${fmtDate(week.checkin_due_at, { weekday: true, time: true, dateStyle: 'short' })}`, 'error');
    }
    openCheckinForm(week, checkin);
  } else {
    const assignment = state.studentData.assignments.find((item) => item.id === dataset.assignmentId);
    const submission = maps.homework.get(assignment.id);
    if (submission?.status === 'returned') return showHomeworkFeedback(submission, assignment);
    if (submission?.status === 'submitted') return modal({
      title: 'Your homework',
      subtitle: assignment.title,
      wide: true,
      body: `<div class="success-banner">Submitted. Your teacher will return corrections and feedback here.</div>${submittedHomeworkBlock(assignment, submission)}`,
      footer: '<button class="btn primary" data-close-modal>Done</button>',
    });
    openHomeworkForm(assignment, submission);
  }
}

const checkinQuestions = [
  { key: 'attendance', text: "Did you attend or watch this week's class?", type: 'choice', required: true, options: ['I attended live', 'I watched the recording', 'Not yet'] },
  { key: 'reviewed', text: "Did you review this week's material?", type: 'choice', required: true, options: ['Yes', 'No'] },
  { key: 'understanding', text: 'How well do you understand this week’s material?', type: 'scale', required: true },
  { key: 'confidence', text: 'How confident are you feeling right now?', type: 'scale', required: true },
  { key: 'weeklyWin', text: "What's your weekly win?", description: 'Anything big or small to do with Irish.', type: 'text', required: true },
  { key: 'support', text: 'Is there anything you are struggling with or need help with?', type: 'text', required: false },
];

function openCheckinForm(week, existing) {
  state.checkinForm = { week, step: 0, answers: { ...(existing?.answers || {}) } };
  renderCheckinStep();
}

function renderCheckinStep() {
  const form = state.checkinForm;
  const question = checkinQuestions[form.step];
  const answer = form.answers[question.key];
  let input = '';
  if (question.type === 'choice') input = `<div class="choice-list">${question.options.map((option) => `<button class="choice ${answer === option ? 'selected' : ''}" data-checkin-choice="${escapeHtml(option)}">${escapeHtml(option)}</button>`).join('')}</div>`;
  else if (question.type === 'scale') input = `<div class="scale-list">${Array.from({ length: 10 }, (_, index) => index + 1).map((value) => `<button class="scale ${answer === value ? 'selected' : ''}" data-checkin-scale="${value}">${value}</button>`).join('')}</div>`;
  else input = `<textarea id="checkin-text" placeholder="${question.required ? 'Type your answer' : 'Optional'}">${escapeHtml(answer || '')}</textarea>`;
  modal({
    title: 'Weekly check-in', subtitle: `Week of ${fmtWeek(form.week.week_start)}`,
    body: `<div class="rolling-form"><div class="progress"><span style="width:${((form.step + 1) / checkinQuestions.length) * 100}%"></span></div><div class="rolling-stage"><div class="rolling-kicker">Question ${form.step + 1} of ${checkinQuestions.length}</div><div class="rolling-question">${escapeHtml(question.text)}</div>${question.description ? `<div class="required-note">${escapeHtml(question.description)}</div>` : `<div class="required-note">${question.required ? 'Required' : 'Optional'}</div>`}${input}<div id="rolling-error"></div></div><div class="rolling-footer"><button class="btn" id="checkin-back" ${form.step === 0 ? 'disabled' : ''}>Back</button><span class="save-indicator">Drafts save automatically</span><button class="btn primary" id="checkin-next">${form.step === checkinQuestions.length - 1 ? 'Submit check-in' : 'Save and continue'}</button></div></div>`,
    onOpen() {
      document.querySelectorAll('[data-checkin-choice]').forEach((button) => button.addEventListener('click', () => { form.answers[question.key] = button.dataset.checkinChoice; saveCheckinDraft(); renderCheckinStep(); }));
      document.querySelectorAll('[data-checkin-scale]').forEach((button) => button.addEventListener('click', () => { form.answers[question.key] = Number(button.dataset.checkinScale); saveCheckinDraft(); renderCheckinStep(); }));
      document.getElementById('checkin-text')?.addEventListener('input', debounce((event) => { form.answers[question.key] = event.target.value; saveCheckinDraft(); }, 500));
      document.getElementById('checkin-back').addEventListener('click', () => { captureCheckinText(question); if (form.step > 0) { form.step -= 1; renderCheckinStep(); } });
      document.getElementById('checkin-next').addEventListener('click', async () => {
        captureCheckinText(question);
        if (question.required && !String(form.answers[question.key] ?? '').trim()) {
          document.getElementById('rolling-error').innerHTML = '<div class="error-banner" style="margin-top:10px">Please answer this question.</div>'; return;
        }
        await saveCheckinDraft();
        if (form.step < checkinQuestions.length - 1) { form.step += 1; renderCheckinStep(); }
        else submitCheckin();
      });
    },
  });
}

function captureCheckinText(question) {
  const input = document.getElementById('checkin-text');
  if (input) state.checkinForm.answers[question.key] = input.value.trim();
}

async function saveCheckinDraft() {
  if (!state.checkinForm) return;
  try { await api(`/api/student/checkins/${state.checkinForm.week.id}/draft`, { method: 'PUT', body: { answers: state.checkinForm.answers } }); }
  catch (error) { console.error(error); }
}

async function submitCheckin() {
  /* Pressing Submit used to do nothing visible for as long as two requests took,
     then blank the form, then produce a celebration. Three moments where there
     should be one.

     The button says what is happening straight away, the confetti fires the
     instant the work is accepted rather than after the page has caught up, and
     the form is replaced by the celebration rather than closed and followed by
     it — no gap, no flash of the screen underneath. */
  const button = document.getElementById('checkin-next');
  const label = button?.textContent;
  if (button) { button.disabled = true; button.textContent = 'Sending…'; }

  try {
    await api(`/api/student/checkins/${state.checkinForm.week.id}/submit`, { method: 'POST', body: { answers: state.checkinForm.answers } });
  } catch (error) {
    if (button) { button.disabled = false; button.textContent = label; }
    return showToast(error.message, 'error');
  }

  // It is in. Say so before anything else is waited on.
  celebrate();
  state.studentData = await api('/api/student/bootstrap');
  renderStudent();
  const progress = studentProgress();
  celebrationScreen({
    title: 'Check-in sent. Maith thú!',
    line: 'Your teacher will read it and come back to you in your weekly tracker.',
    progress, milestone: progress.justHit, alreadyCelebrated: true,
  });
  /* A milestone earns a second burst, now that we know there was one. */
  if (progress.justHit) celebrate({ big: true });
}

async function openHomeworkForm(assignment, submission) {
  try {
    const data = await api(`/api/student/assignments/${assignment.id}`);
    /* A hard deadline that has passed closes the assignment outright. The
       questions do not come back from the server, and offering an empty form
       behind a refusal would be worse than saying so. */
    if (!data.assignment.open) return closedAssignmentNotice(data.assignment, data.submission);
    const dialects = (Array.isArray(data.assignment.dialects) ? data.assignment.dialects : [])
      .map((entry) => (typeof entry === 'string' ? entry : entry.key));
    state.homeworkForm = { assignment: data.assignment, submission: data.submission, step: data.submission?.current_question || 0, answers: Array.isArray(data.submission?.answers) ? [...data.submission.answers] : data.assignment.questions.map(() => ''), files: data.submission?.files || [],
      listening: {
        dialect: dialects[0] || 'connacht',
        // Where the teacher set the toggle to start. The student owns it after that.
        textShown: Boolean(data.assignment.listening_text_shown),
        at: 0, plays: 0,
      } };
    /* The teacher's explanation page comes first, the once: a student who
       has started (an answer in the draft, or a later question) lands back
       where they were, with the page a button away. */
    const form = state.homeworkForm;
    const started = form.step > 0 || form.answers.some((a) => String(a || '').trim());
    if (homeworkHasIntro(data.assignment) && !started) renderHomeworkIntro(); else renderHomeworkStep();
  } catch (error) { showToast(error.message, 'error'); }
}

/* What a student sees when a hard deadline has gone. Their own work, if they
   submitted, and otherwise the plain fact of it. */
function closedAssignmentNotice(assignment, submission) {
  const submitted = submission && submission.status !== 'draft';
  modal({
    title: assignment.title,
    subtitle: `Closed ${fmtDate(assignment.deadline_at, { weekday: true, time: true, dateStyle: 'medium' })}`,
    body: submitted
      ? `<div class="closed-note is-in">
           <strong>You handed this in.</strong>
           <span>The deadline has since passed, so it can no longer be changed.</span>
         </div>
         ${submittedHomeworkBlock(assignment, submission)}`
      : `<div class="closed-note">
           <strong>This deadline has passed.</strong>
           <span>It was a hard deadline, so the assignment is closed and cannot be submitted now. If you need it reopened, ask in the community or reply to your feedback email.</span>
         </div>`,
    footer: '<button class="btn primary" data-close-modal>Close</button>',
  });
}

function loomEmbed(url) {
  if (!url) return '';
  const match = url.match(/loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/);
  if (!match) return `<a class="btn small" target="_blank" rel="noopener" href="${escapeHtml(url)}">Open Loom video</a>`;
  return `<iframe title="Assignment video" src="https://www.loom.com/embed/${match[1]}" style="width:100%;aspect-ratio:16/9;border:0;border-radius:10px;margin-bottom:14px" allowfullscreen></iframe>`;
}

/* A listening activity, above the questions.
   ------------------------------------------------------------------
   Persistent across the questions rather than living on the first one: a
   comprehension is answered while listening, and a player that disappeared at
   question two would make the exercise impossible.

   The rolling form rebuilds its body on every step, so the audio element is
   rebuilt with it. Where the student had got to is kept in form state and put
   back afterwards, otherwise moving to question two would start the story
   again from the beginning. */
const DIALECT_LABELS = {
  connacht: 'Connacht', munster: 'Munster', ulster: 'Ulster', standard: 'Standard',
};

/* What the tab says. The teacher's own label wins, so a recording can be tagged
   "Corca Dhuibhne" or named after the speaker rather than carrying the portal's
   idea of what the dialect is called.

   A single recording filed under standard means "no particular dialect", so it
   gets no tag at all unless the teacher wrote one. Calling it Standard would be
   claiming something nobody said. */
function dialectTag(entry) {
  if (!entry) return '';
  if (entry.label) return entry.label;
  if (entry.key === 'standard') return '';
  return DIALECT_LABELS[entry.key] || entry.key;
}

function listeningPanel(assignment, form) {
  if (assignment.kind !== 'listening') return '';
  const available = (Array.isArray(assignment.dialects) ? assignment.dialects : [])
    // Older payloads sent bare keys; both shapes read the same way.
    .map((entry) => (typeof entry === 'string' ? { key: entry, label: null } : entry));
  const listen = form.listening;
  const current = available.find((entry) => entry.key === listen.dialect) || available[0];

  if (!available.length) {
    return `<div class="listen-panel"><p class="muted small">The recording for this story is not ready yet. Tell your teacher.</p>
      ${assignment.listening_text ? `<div class="listen-text">${escapeHtml(assignment.listening_text)}</div>` : ''}</div>`;
  }

  return `<div class="listen-panel">
    <div class="listen-head">
      <strong>${svg.play || svg.video} Listen to the story</strong>
      ${available.length > 1 ? `<div class="listen-dialects" role="group" aria-label="Which dialect to listen in">
        ${available.map((entry) => `<button type="button" class="listen-dialect ${entry.key === listen.dialect ? 'active' : ''}" data-dialect="${escapeHtml(entry.key)}">${escapeHtml(dialectTag(entry))}</button>`).join('')}
      </div>` : dialectTag(available[0]) ? `<span class="listen-tag">${escapeHtml(dialectTag(available[0]))}</span>` : ''}
    </div>
    <audio id="listen-audio" class="listen-audio" controls preload="metadata"
      src="/api/media/listening/${assignment.id}/${encodeURIComponent(listen.dialect)}"></audio>
    <div class="listen-actions">
      <button type="button" class="text-link" id="listen-toggle-text">${listen.textShown ? 'Hide the text' : 'Show the text'}</button>
      ${available.length > 1 && dialectTag(current) ? `<span class="listen-tag">${escapeHtml(dialectTag(current))}</span>` : ''}
      <span class="muted small">${listen.plays ? `Played ${listen.plays} time${listen.plays === 1 ? '' : 's'}` : 'Play it as often as you like'}</span>
    </div>
    <div class="listen-text" id="listen-text" ${listen.textShown ? '' : 'hidden'}>${escapeHtml(assignment.listening_text || '')}</div>
  </div>`;
}

function bindListeningPanel() {
  const form = state.homeworkForm;
  if (!form || form.assignment.kind !== 'listening') return;
  const audio = document.getElementById('listen-audio');
  if (!audio) return;
  const listen = form.listening;

  /* Put the student back where they were before the step changed, and only
     then start following the position again. */
  if (listen.at > 0) {
    audio.addEventListener('loadedmetadata', () => { audio.currentTime = Math.min(listen.at, audio.duration || listen.at); }, { once: true });
  }
  audio.addEventListener('timeupdate', () => { listen.at = audio.currentTime; });
  audio.addEventListener('play', () => {
    /* Counted per press rather than per second, and only when it starts from
       somewhere near the beginning, so scrubbing back over a sentence does not
       read as playing the whole story again. */
    if (audio.currentTime < 1) listen.plays += 1;
  });

  document.querySelectorAll('[data-dialect]').forEach((button) => button.addEventListener('click', () => {
    if (button.dataset.dialect === listen.dialect) return;
    // A different voice is a different recording, so it starts at the beginning.
    listen.dialect = button.dataset.dialect;
    listen.at = 0;
    renderHomeworkStep();
  }));

  document.getElementById('listen-toggle-text')?.addEventListener('click', () => {
    listen.textShown = !listen.textShown;
    const text = document.getElementById('listen-text');
    if (text) text.hidden = !listen.textShown;
    const button = document.getElementById('listen-toggle-text');
    if (button) button.textContent = listen.textShown ? 'Hide the text' : 'Show the text';
  });
}

const homeworkHasIntro = (assignment) => Boolean(String(assignment?.instructions || '').trim());

/* The page a student reads before the first question: what the teacher
   wrote under Instructions, with the video and any files, and one button.
   Reached again from any question, so nobody has to remember it all. */
function renderHomeworkIntro() {
  const form = state.homeworkForm, assignment = form.assignment;
  const started = form.step > 0 || form.answers.some((a) => String(a || '').trim());
  modal({
    title: assignment.title, subtitle: `Due ${fmtDate(assignment.reopened_until || assignment.deadline_at, { time: true })}`, wide: true,
    body: `<div class="rolling-form"><div class="progress"><span style="width:0%"></span></div><div class="rolling-stage hw-intro">
      <div class="rolling-kicker">Before you start</div>
      <div class="hw-intro-text">${richText(assignment.instructions)}</div>
      ${loomEmbed(assignment.loom_url)}
      ${assignment.resources.length ? `<div class="hw-intro-files">${assignment.resources.map((resource) => `<a class="resource-chip" target="_blank" rel="noopener" href="${escapeHtml(resource.fileUrl || resource.file_url)}">📎 ${escapeHtml(resource.fileName || resource.file_name)}</a>`).join('')}</div>` : ''}
      <div class="hw-intro-count">${assignment.questions.length} ${assignment.questions.length === 1 ? 'question' : 'questions'}</div>
    </div><div class="rolling-footer"><button class="btn" id="homework-exit">Back to deadlines</button><div><button class="btn primary" id="homework-start">${started ? 'Back to the questions' : 'Start the homework'}</button></div></div></div>`,
    onOpen() {
      document.getElementById('homework-exit').addEventListener('click', closeModal);
      document.getElementById('homework-start').addEventListener('click', () => renderHomeworkStep());
    },
  });
}

function renderHomeworkStep() {
  const form = state.homeworkForm, assignment = form.assignment, question = assignment.questions[form.step];
  const hasIntro = homeworkHasIntro(assignment);
  modal({
    title: assignment.title, subtitle: `Due ${fmtDate(assignment.reopened_until || assignment.deadline_at, { time: true })}`, wide: true,
    body: `<div class="rolling-form"><div class="progress"><span style="width:${((form.step + 1) / assignment.questions.length) * 100}%"></span></div><div class="rolling-stage">${listeningPanel(assignment, form)}${form.step === 0 && !hasIntro ? loomEmbed(assignment.loom_url) : ''}${form.step === 0 && !hasIntro && assignment.resources.length ? `<div style="margin-bottom:14px">${assignment.resources.map((resource) => `<a class="resource-chip" target="_blank" rel="noopener" href="${escapeHtml(resource.fileUrl || resource.file_url)}">📎 ${escapeHtml(resource.fileName || resource.file_name)}</a>`).join('')}</div>` : ''}<div class="rolling-kicker">Question ${form.step + 1} of ${assignment.questions.length}</div><div class="rolling-question">${escapeHtml(question.prompt)}</div>${question.imageUrl ? `<img src="${escapeHtml(question.imageUrl)}" alt="" style="max-width:100%;max-height:260px;border-radius:10px;margin-bottom:13px">` : ''}<div class="required-note">${question.required ? 'Required' : 'Optional'}</div><textarea id="homework-answer" placeholder="Type your answer">${escapeHtml(form.answers[form.step] || '')}</textarea>${form.step === assignment.questions.length - 1 ? homeworkUploadPanel(assignment, form) : ''}<div id="rolling-error"></div></div><div class="rolling-footer"><button class="btn" id="homework-exit">Back to deadlines</button><div>${hasIntro ? '<button class="btn" id="homework-instructions">Instructions</button> ' : ''}<button class="btn" id="homework-back" ${form.step === 0 && !hasIntro ? 'disabled' : ''}>Previous</button> <button class="btn primary" id="homework-next">${form.step === assignment.questions.length - 1 ? 'Submit homework' : 'Save and continue'}</button></div></div></div>`,
    onOpen() {
      const answer = document.getElementById('homework-answer');
      bindHomeworkUploads();
      bindListeningPanel();
      answer.addEventListener('input', debounce(() => { form.answers[form.step] = answer.value; saveHomeworkDraft(); }, 500));
      document.getElementById('homework-exit').addEventListener('click', async () => { form.answers[form.step] = answer.value; await saveHomeworkDraft(); closeModal(); });
      document.getElementById('homework-back').addEventListener('click', async () => { form.answers[form.step] = answer.value; await saveHomeworkDraft(); if (form.step > 0) { form.step -= 1; renderHomeworkStep(); } else if (hasIntro) renderHomeworkIntro(); });
      document.getElementById('homework-instructions')?.addEventListener('click', async () => { form.answers[form.step] = answer.value; await saveHomeworkDraft(); renderHomeworkIntro(); });
      document.getElementById('homework-next').addEventListener('click', async () => {
        form.answers[form.step] = answer.value.trim();
        if (question.required && !form.answers[form.step]) { document.getElementById('rolling-error').innerHTML = '<div class="error-banner" style="margin-top:10px">Please answer this question.</div>'; return; }
        await saveHomeworkDraft();
        if (form.step < assignment.questions.length - 1) { form.step += 1; renderHomeworkStep(); }
        else submitHomework();
      });
    },
  });
}

const FILE_TYPE_ACCEPT = {
  image: '.jpg,.jpeg,.png,.webp,.heic,.heif',
  pdf: '.pdf',
  word: '.docx',
  text: '.txt',
};
const FILE_TYPE_NAMES = { image: 'photos', pdf: 'PDFs', word: 'Word documents', text: 'text files' };

function fmtBytes(bytes) {
  if (!bytes) return '';
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/* Where a student hands work up. Only shown when the teacher turned uploads on
   for this assignment, and only accepting the formats they chose. */
function homeworkUploadPanel(assignment, form) {
  if (!assignment.allow_uploads) return '';
  const types = assignment.accepted_file_types || [];
  const files = form.files || [];
  const accept = types.map((type) => FILE_TYPE_ACCEPT[type]).filter(Boolean).join(',');
  const names = types.map((type) => FILE_TYPE_NAMES[type]).filter(Boolean);
  const full = files.length >= (assignment.max_files || 3);

  return `<div class="upload-panel" id="upload-panel">
    <div class="upload-panel-head">
      <strong>${assignment.uploads_required ? 'Upload your work' : 'Upload your work, optional'}</strong>
      <span class="muted small">${names.length ? `Takes ${names.join(', ')}` : ''} · up to ${assignment.max_files || 3} file${(assignment.max_files || 3) === 1 ? '' : 's'}</span>
    </div>
    <div class="upload-list" id="upload-list">${files.map((file) => `
      <div class="upload-item">
        <span class="upload-name">${escapeHtml(file.fileName)}</span>
        <span class="upload-meta">${escapeHtml(fmtBytes(file.sizeBytes))}${file.extractionState === 'done' ? ' · read' : file.extractionState === 'failed' ? ' · could not be read automatically' : ''}</span>
        <button type="button" class="text-link" data-remove-file="${file.id}">Remove</button>
      </div>`).join('') || '<div class="muted small">Nothing uploaded yet.</div>'}</div>
    ${full ? `<div class="muted small">That is the maximum for this assignment.</div>`
      : `<label class="upload-drop"><input type="file" id="homework-file" accept="${escapeHtml(accept)}" hidden>
          <span>${svg.upload} Choose a file</span>
          <small>A photo of handwritten work is grand. It is read automatically so your teacher can correct it.</small>
        </label>`}
    <div class="upload-status" id="upload-status"></div>
  </div>`;
}

async function bindHomeworkUploads() {
  const input = document.getElementById('homework-file');
  const status = document.getElementById('upload-status');
  const form = state.homeworkForm;

  document.querySelectorAll('[data-remove-file]').forEach((button) => button.addEventListener('click', async () => {
    try {
      await api(`/api/student/files/${button.dataset.removeFile}`, { method: 'DELETE' });
      form.files = (form.files || []).filter((file) => file.id !== button.dataset.removeFile);
      renderHomeworkStep();
    } catch (error) { showToast(error.message, 'error'); }
  }));

  input?.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    status.textContent = 'Uploading and reading your work…';
    status.className = 'upload-status busy';
    try {
      const body = new FormData();
      body.append('file', file, file.name);
      const uploaded = await api(`/api/student/assignments/${form.assignment.id}/files`, { method: 'POST', body });
      form.files = [...(form.files || []), uploaded];
      renderHomeworkStep();
      showToast(uploaded.extractionState === 'done' ? 'Uploaded and read' : 'Uploaded. Your teacher will read it themselves.');
    } catch (error) {
      status.textContent = error.message;
      status.className = 'upload-status error';
    }
  });
}

async function saveHomeworkDraft() {
  const form = state.homeworkForm;
  if (!form) return;
  try { await api(`/api/student/assignments/${form.assignment.id}/draft`, { method: 'PUT', body: { answers: form.answers, currentQuestion: form.step } }); }
  catch (error) { console.error(error); }
}

async function submitHomework() {
  // Same shape as the check-in, and for the same reason: handing work in should
  // be one moment, not a silence followed by a blank screen followed by a party.
  const form = state.homeworkForm;
  const button = document.getElementById('homework-next');
  const label = button?.textContent;
  if (button) { button.disabled = true; button.textContent = 'Sending…'; }

  try {
    await api(`/api/student/assignments/${form.assignment.id}/submit`, { method: 'POST', body: {
      answers: form.answers,
      ...(form.assignment.kind === 'listening'
        ? { listeningDialect: form.listening.dialect, listeningPlays: form.listening.plays }
        : {}),
    } });
  } catch (error) {
    if (button) { button.disabled = false; button.textContent = label; }
    return showToast(error.message, 'error');
  }

  celebrate();
  state.studentData = await api('/api/student/bootstrap');
  renderStudent();
  const progress = studentProgress();
  celebrationScreen({
    title: 'Homework in. Go hiontach!',
    line: 'Corrections and feedback will appear in your weekly tracker once your teacher has been through it.',
    progress, milestone: progress.justHit, alreadyCelebrated: true,
  });
  if (progress.justHit) celebrate({ big: true });
}

async function showCheckinFeedback(checkin, week) {
  const wasUnread = !checkin.feedback_read_at;
  await api(`/api/student/checkins/${checkin.id}/read-feedback`, { method: 'POST' }).catch(() => {});
  checkin.feedback_read_at = new Date().toISOString();
  if (wasUnread) {
    state.studentData.notifications = Math.max(0, state.studentData.notifications - 1);
    renderStudent();
  }
  const written = checkin.teacher_feedback || checkin.ai_feedback || '';
  modal({
    title: 'Your check-in feedback',
    subtitle: `Week of ${fmtWeek(week.week_start)}`,
    body: `${studentVoiceNote(checkin.voice_note)}
      ${written ? `<div class="section-title">Feedback from your teacher</div><div class="feedback-box"><h3>✓ Feedback returned</h3><p>${richText(written)}</p></div>` : ''}
      ${submittedCheckinBlock(checkin)}`,
    footer: '<button class="btn primary" data-close-modal>Done</button>',
  });
}

/* A mark, once the teacher has released it.
   ------------------------------------------------------------------
   Only ever drawn from the teacher's columns. The machine's are not sent to a
   student at all, so there is nothing here to fall back to and nothing to
   accidentally show early. */
function studentScoreBlock(assignment, submission) {
  if (assignment.kind !== 'listening') return '';
  const score = submission.teacher_score;
  const max = submission.teacher_max;
  if (score === null || score === undefined || !max) return '';
  const marks = Array.isArray(submission.teacher_marks) ? submission.teacher_marks : [];
  const pct = Math.round((score / max) * 100);
  return `<div class="student-score">
    <div class="student-score-head">
      <strong>${score} out of ${max}</strong>
      <span class="muted small">${pct}%</span>
    </div>
    <div class="plan-bar"><i style="width:${pct}%"></i></div>
    ${marks.length ? `<ul class="student-score-list">${marks.map((mark, index) => `
      <li><span>Question ${Number(mark.position ?? index) + 1}</span>
        <span class="muted small">${Number(mark.awarded) || 0} of ${Number(mark.available) || 0}</span></li>`).join('')}</ul>` : ''}
  </div>`;
}

async function showHomeworkFeedback(submission, assignment) {
  const wasUnread = !submission.feedback_read_at;
  await api(`/api/student/homework/${submission.id}/read-feedback`, { method: 'POST' }).catch(() => {});
  submission.feedback_read_at = new Date().toISOString();
  if (wasUnread) {
    state.studentData.notifications = Math.max(0, state.studentData.notifications - 1);
    renderStudent();
  }
  const corrections = submission.teacher_corrections || submission.ai_corrections || '';
  const general = submission.teacher_general_feedback || submission.ai_general_feedback || '';
  modal({
    title: assignment.title,
    subtitle: 'Feedback from your teacher',
    wide: true,
    body: `${studentScoreBlock(assignment, submission)}
      ${studentVoiceNote(submission.voice_note)}
      ${corrections ? `<div class="section-title">Corrections</div><p class="muted small corr-intro">What you wrote, with the slips marked, and the sentence put right underneath.</p>${correctionsHtml(corrections)}` : ''}
      ${general ? `<div class="section-title">General feedback</div><div class="feedback-box"><h3>✓ Feedback returned</h3><p>${richText(general)}</p></div>` : ''}
      ${submittedHomeworkBlock(assignment, submission)}`,
    footer: '<button class="btn primary" data-close-modal>Done</button>',
  });
}

const CHECKIN_LABELS = {
  attendance: "Did you attend or watch this week's class?",
  reviewed: "Did you review this week's material?",
  understanding: 'How well do you understand this week’s material?',
  confidence: 'How confident are you feeling?',
  weeklyWin: "What's your weekly win?",
  support: 'Anything you are struggling with?',
};

/* A student's own answers, read back to them. Once something is handed in the
   first thing anyone wants to know is what they actually said. */
function submittedCheckinBlock(checkin) {
  const answers = checkin?.answers || {};
  const rows = [
    ['attendance', answers.attendance],
    ['reviewed', answers.reviewed],
    ['understanding', answers.understanding ? `${answers.understanding}/10` : ''],
    ['confidence', answers.confidence ? `${answers.confidence}/10` : ''],
    ['weeklyWin', answers.weeklyWin],
    ['support', answers.support],
  ].filter(([, value]) => String(value ?? '').trim());
  if (!rows.length) return '';
  return `<div class="section-title">What you sent</div>
    <div class="my-answers">${rows.map(([key, value]) => `<div class="my-answer">
      <small>${escapeHtml(CHECKIN_LABELS[key] || key)}</small>
      <p>${escapeHtml(String(value))}</p>
    </div>`).join('')}</div>`;
}

function submittedHomeworkBlock(assignment, submission) {
  const answers = Array.isArray(submission?.answers) ? submission.answers : [];
  const questions = assignment?.questions || [];
  const files = submission?.files || [];
  if (!questions.length && !files.length) return '';
  return `<div class="section-title">What you sent</div>
    <div class="my-answers">${questions.map((question, index) => `<div class="my-answer">
      <small>${escapeHtml(question.prompt)}</small>
      <p>${escapeHtml(answers[index] || 'You left this one blank.')}</p>
    </div>`).join('')}
    ${files.length ? `<div class="my-answer">
      <small>Files you uploaded</small>
      <div class="my-files">${files.map((file) => `<a class="btn small" href="/api/media/homework-file/${file.id}" target="_blank" rel="noopener">${svg.book} ${escapeHtml(file.fileName)}</a>`).join('')}</div>
    </div>` : ''}</div>`;
}

function studentVoiceNote(note) {
  if (!note) return '';
  return `<div class="voice-note-card student">
    <div class="voice-note-head"><span class="voice-note-title">${svg.mic} Voice note from your teacher</span><span class="muted small">${fmtDuration(note.seconds)}</span></div>
    <div class="voice-note-body"><div class="voice-player"><audio controls preload="metadata" src="${escapeHtml(note.url)}"></audio></div></div>
  </div>`;
}

function debounce(fn, delay) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
}

/* Bootstrap */
async function loadApplication() {
  if (state.user.role === 'admin') await loadAdmin();
  else await loadStudent();
  await followLink();
}

/* Where an email meant to send somebody.
   ------------------------------------------------------------------
   Every reminder has always carried a link with the destination in it, and
   nothing ever read it: the homework reminder's ?assignment= was written into
   the URL, sent to students for months, and landed every one of them on the
   calendar with no idea why the button had not worked.

   Read once, after the screen has loaded, and then cleared out of the address
   bar so a refresh does not reopen whatever it named. A query parameter rather
   than a fragment, because it survives the sign-in round trip: somebody
   following this link from an email is usually signed out, and the fragment
   would be gone by the time they were back. */
async function followLink() {
  const params = new URLSearchParams(location.search);
  const go = params.get('go');
  if (!go) return;

  // Taken out of the address bar first, so a failure below cannot leave a link
  // that reopens the same thing on every refresh.
  const clean = new URL(location.href);
  ['go', 'id'].forEach((key) => clean.searchParams.delete(key));
  history.replaceState(null, '', clean.pathname + clean.search + clean.hash);

  /* view:<name> and admin:<name> are how the gg-hub shell opens one of this app's
     screens inside its own frame; the named links below are the ones emails use. */
  if (go.startsWith('admin:')) {
    if (!isAdmin()) return;
    const [view, classId] = go.slice(6).split('/');
    state.view = view;
    if (classId) state.activeClassId = classId;
    return renderAdmin();
  }
  if (go.startsWith('view:') && isAdmin()) {
    // A teacher following a student link lands on the teacher's own version of that screen.
    const map = { tracker: 'tracker', community: 'community', mockoral: 'mockorals', sraith: 'sraith', courses: 'courses', calendar: 'assignments', live: 'live' };
    const view = map[go.slice(5)];
    if (!view) return;
    if (view === 'tracker' && !state.activeClassId) state.activeClassId = (state.classes || []).find((k) => k.active)?.id || state.classes?.[0]?.id || null;
    state.view = view;
    return renderAdmin();
  }
  if (isAdmin()) return; // These links are written to students.
  if (go.startsWith('view:')) return showStudentView(go.slice(5));
  // item:homework:<assignment id> / item:checkin:<week id>: the tracker with that item open, as the gg-hub calendar asks
  if (go.startsWith('item:')) {
    const [, kind, itemId] = go.split(':');
    showStudentView('tracker');
    if (kind === 'homework') openStudentItem({ openStudentItem: 'homework', assignmentId: itemId });
    else if (kind === 'checkin') openStudentItem({ openStudentItem: 'checkin', weekId: itemId });
    return;
  }
  const id = params.get('id');
  try {
    if (go === 'calendar') return showStudentView('calendar');
    if (go === 'tracker') return showStudentView('tracker');
    if (go === 'mockoral') return showStudentView('mockoral');
    if (go === 'community') {
      if (state.studentData?.hasCommunity) return showStudentView('community');
      return showStudentView('calendar');
    }
    if (go === 'assignment' && id) {
      showStudentView('calendar');
      const assignment = (state.studentData?.assignments || []).find((row) => row.id === id);
      /* An assignment that is gone, or belongs to somebody else's class, simply
         leaves them on the calendar rather than on an error. */
      /* Through the same door as the calendar card: work already handed in is
         shown as handed in, not reopened as a form whose autosave would have
         turned the submission back into a draft. */
      if (assignment) openStudentItem({ openStudentItem: 'homework', assignmentId: assignment.id });
      return;
    }
  } catch (error) {
    console.error(`Could not follow the link from that email: ${error.message}`);
  }
}

async function boot() {
  // Framed by the gg-hub shell: that shell has the navigation, so this app shows only its screen.
  if (new URLSearchParams(location.search).get('embed') === '1') {
    document.body.classList.add('embedded');
    // Tell the shell about anything that goes wrong in here; it has no other way to see it.
    const tell = (message) => { try { window.parent.postMessage({ source: 'gg-portal', error: String(message).slice(0, 500) }, '*'); } catch {} };
    window.addEventListener('error', (event) => tell(event.message || event.error));
    window.addEventListener('unhandledrejection', (event) => tell(event.reason?.message || event.reason));
  }
  try {
    const data = await api('/api/auth/me');
    state.user = data.user;
    // The teacher console keeps its own section list even when framed; students get the shell's.
    document.body.classList.toggle('is-admin', state.user.role === 'admin');
    if (state.user.mustChangePassword) renderAuth('change');
    else if (state.user.mustSetAvatar && !state.user.hasAvatar) renderAuth('avatar');
    else await loadApplication();
  } catch {
    renderAuth(new URLSearchParams(location.search).has('reset') ? 'reset' : 'login');
  }
}

boot();

/* ---- Sraith Pictiúr -------------------------------------------------- */
/* The ten picture stories from the Irish for Primary Teaching course book,
   for revision. Each Sraith is its six pictures: the sentences for the
   picture on the left as a list, Irish with the English beneath it, a listen
   button at the end of each Irish sentence, and the picture on the right.
   The English can be hidden to test yourself and the speech slowed; both
   choices are remembered on the device. */
const SRAITH_PREFS = 'gg_sraith_prefs';
function sraithPrefs() {
  try { return { english: true, slow: false, ...JSON.parse(localStorage.getItem(SRAITH_PREFS) || '{}') }; }
  catch { return { english: true, slow: false }; }
}
function saveSraithPrefs(prefs) { try { localStorage.setItem(SRAITH_PREFS, JSON.stringify(prefs)); } catch { /* private window */ } }
const sraithCache = new Map();
const srTwo = (n) => String(n).padStart(2, '0');

function sraithView() {
  if (state.sraithSlug) return '<div id="sraith-root" class="sraith"><div class="sr-loading">Opening the Sraith…</div></div>';
  const header = state.user.role === 'admin'
    ? '<div class="page-header"><div><div class="page-kicker">Revision</div><h1 class="page-title">Sraith Pictiúr</h1></div></div>'
    : studentHeader();
  return `${header}<div id="sraith-root" class="sraith"><div class="sr-loading">Loading the Sraith…</div></div>`;
}

async function bindSraith() {
  const root = document.getElementById('sraith-root');
  if (!root) return;
  try {
    if (state.sraithSlug) {
      const key = `s:${state.sraithSlug}`;
      if (!sraithCache.has(key)) sraithCache.set(key, await api(`/api/sraith/s/${encodeURIComponent(state.sraithSlug)}`));
      renderSraithStory(root, sraithCache.get(key));
    } else {
      if (!sraithCache.has('index')) sraithCache.set('index', (await api('/api/sraith')).sraith);
      renderSraithIndex(root, sraithCache.get('index'));
    }
  } catch (error) {
    root.innerHTML = `<div class="empty-state"><h3>The Sraith did not open</h3><p>${escapeHtml(error.message)}</p></div>`;
  }
}

function openSraith(slug) {
  srStop();
  state.sraithSlug = slug || null;
  if (state.user.role === 'admin') renderAdmin(); else renderStudent();
  window.scrollTo({ top: 0 });
}

function renderSraithIndex(root, list) {
  root.innerHTML = `<div class="sr-index">${list.map((s) => `
    <button class="sr-item" type="button" data-sraith-open="${escapeHtml(s.slug)}">
      <span class="sr-thumb">${s.cover
        ? `<img src="${escapeHtml(s.cover.src)}" alt="" loading="lazy" width="${s.cover.width}" height="${s.cover.height}">`
        : '<span class="sr-thumb-empty">Pictures to come</span>'}</span>
      <span class="sr-item-meta"><span>${srTwo(s.n)}</span><span>${s.sentences} sentences</span></span>
      <span class="sr-item-title" lang="ga">${escapeHtml(s.title)}</span>
    </button>`).join('')}</div>`;
  root.querySelectorAll('[data-sraith-open]').forEach((b) => b.addEventListener('click', () => openSraith(b.dataset.sraithOpen)));
}

/* The listen button sits at the end of the sentence, bound to its last word
   so a line that wraps never leaves the button alone on the next row. */
function sraithLine(s, key) {
  const text = String(s.ga);
  const cut = text.lastIndexOf(' ');
  const head = cut > 0 ? escapeHtml(text.slice(0, cut)) + ' ' : '';
  const tail = escapeHtml(cut > 0 ? text.slice(cut + 1) : text);
  return `<li class="sr-line" data-audio="${escapeHtml(s.audio)}" data-key="${key}">
    <p class="sr-ga" lang="ga">${head}<span class="sr-nowrap">${tail}<button class="sr-say" type="button" aria-label="Listen: ${escapeHtml(text)}" title="Listen">${svg.speaker}</button></span></p>
    ${s.en ? `<p class="sr-en"><span>${escapeHtml(s.en)}</span></p>` : ''}
  </li>`;
}

function srSection({ id, label, lines, keyPrefix, image, n, playLabel }) {
  return `<section class="sr-sec ${image ? '' : 'no-pic'}" id="sr-box-${id}">
    <div class="sr-sec-text">
      <div class="sr-sec-head">
        <h2>${label}</h2>
        <button class="sr-playall" type="button" data-sr-playall="${id}" data-label="${playLabel}">${svg.playFill}<span>${playLabel}</span></button>
      </div>
      <ul class="sr-lines">${lines.map((x, i) => sraithLine(x, `${keyPrefix}-${i}`)).join('')}</ul>
    </div>
    ${image ? `<figure class="sr-pic"><button type="button" class="sr-pic-btn" data-sr-zoom="${escapeHtml(image.src)}" data-sr-zoom-n="${n}" aria-label="View Pictiúr ${n} larger"><img src="${escapeHtml(image.src)}" alt="Pictiúr ${n}" width="${image.width}" height="${image.height}" loading="${n <= 2 ? 'eager' : 'lazy'}"></button></figure>` : ''}
  </section>`;
}

function renderSraithStory(root, s) {
  const prefs = sraithPrefs();
  const seg = (name, value, label, on) => `<button type="button" data-${name}="${value}" aria-pressed="${on}">${label}</button>`;
  root.classList.toggle('sr-hide-en', !prefs.english);
  root.innerHTML = `
    <header class="sr-head">
      <button class="sr-crumb" type="button" data-sraith-back>${svg.chevronDown}<span>Sraith Pictiúr</span></button>
      <div class="sr-head-row">
        <div>
          <p class="sr-eyebrow">Sraith ${srTwo(s.n)} of ${srTwo(s.total)}</p>
          <h1 lang="ga">${escapeHtml(s.title)}</h1>
        </div>
        <div class="sr-controls">
          <div class="sr-seg"><span class="sr-seg-label">English</span><span class="sr-seg-track" role="group" aria-label="English">${seg('sr-en', 'show', 'Show', prefs.english)}${seg('sr-en', 'hide', 'Hide', !prefs.english)}</span></div>
          <div class="sr-seg"><span class="sr-seg-label">Speed</span><span class="sr-seg-track" role="group" aria-label="Speed">${seg('sr-speed', 'normal', 'Normal', !prefs.slow)}${seg('sr-speed', 'slow', 'Slow', prefs.slow)}</span></div>
        </div>
      </div>
    </header>
    <nav class="sr-tabs" aria-label="Pictures">
      <span class="sr-tabs-label">Pictiúr</span>
      ${s.boxes.map((b) => `<a href="#sr-box-${b.n}" data-sr-jump="${b.n}">${b.n}</a>`).join('')}
      ${s.ending.length ? '<a href="#sr-box-end" data-sr-jump="end" class="sr-tab-end">Críoch</a>' : ''}
    </nav>
    <p class="sr-hint" ${prefs.english ? 'hidden' : ''}>The English is hidden. Tap a line to reveal it.</p>
    ${s.boxes.map((b) => srSection({ id: b.n, label: `Pictiúr ${b.n}`, lines: b.sentences, keyPrefix: b.n, image: b.image, n: b.n, playLabel: 'Play all' })).join('')}
    ${s.ending.length ? srSection({ id: 'end', label: 'Críoch', lines: s.ending, keyPrefix: 'end', image: null, n: 0, playLabel: 'Play all' }) : ''}
    <nav class="sr-pager" aria-label="Other Sraith">
      ${s.prev ? `<button class="sr-pager-btn" type="button" data-sraith-open="${escapeHtml(s.prev.slug)}"><span>Previous</span><strong lang="ga">${escapeHtml(s.prev.title)}</strong></button>` : '<span></span>'}
      ${s.next ? `<button class="sr-pager-btn next" type="button" data-sraith-open="${escapeHtml(s.next.slug)}"><span>Next</span><strong lang="ga">${escapeHtml(s.next.title)}</strong></button>` : '<span></span>'}
    </nav>`;

  root.querySelector('[data-sraith-back]')?.addEventListener('click', () => openSraith(null));
  root.querySelectorAll('[data-sraith-open]').forEach((b) => b.addEventListener('click', () => openSraith(b.dataset.sraithOpen)));
  root.querySelectorAll('[data-sr-en]').forEach((b) => b.addEventListener('click', () => {
    const english = b.dataset.srEn === 'show';
    saveSraithPrefs({ ...sraithPrefs(), english });
    root.classList.toggle('sr-hide-en', !english);
    root.querySelectorAll('[data-sr-en]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    root.querySelectorAll('.sr-line.peek').forEach((n) => n.classList.remove('peek'));
    root.querySelector('.sr-hint').hidden = english;
  }));
  root.querySelectorAll('[data-sr-speed]').forEach((b) => b.addEventListener('click', () => {
    const slow = b.dataset.srSpeed === 'slow';
    saveSraithPrefs({ ...sraithPrefs(), slow });
    root.querySelectorAll('[data-sr-speed]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (srAudio) srAudio.defaultPlaybackRate = srAudio.playbackRate = slow ? 0.75 : 1;
  }));
  const jumpTo = (a) => {
    root.querySelectorAll('[data-sr-jump]').forEach((x) => x.classList.toggle('on', x === a));
    a.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  };
  root.querySelectorAll('[data-sr-jump]').forEach((a) => a.addEventListener('click', (event) => {
    event.preventDefault();
    jumpTo(a);
    document.getElementById(`sr-box-${a.dataset.srJump}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  root.querySelectorAll('.sr-line').forEach((li) => li.addEventListener('click', (event) => {
    // With the English hidden, its line is revealed, not played.
    if (root.classList.contains('sr-hide-en') && event.target.closest('.sr-en')) { li.classList.toggle('peek'); return; }
    if (!event.target.closest('.sr-ga')) return;
    if (li.classList.contains('playing') || li.classList.contains('loading')) { srStop(); return; }
    srPlay([li]);
  }));
  root.querySelectorAll('[data-sr-playall]').forEach((button) => button.addEventListener('click', () => {
    if (button.classList.contains('on')) { srStop(); return; }
    srPlay([...button.closest('.sr-sec').querySelectorAll('.sr-line')], button);
  }));
  root.querySelectorAll('[data-sr-zoom]').forEach((button) => button.addEventListener('click', () => {
    modal({ title: `Pictiúr ${button.dataset.srZoomN}`, subtitle: s.title, wide: true,
      body: `<img class="sr-zoomed" src="${escapeHtml(button.dataset.srZoom)}" alt="Pictiúr ${escapeHtml(button.dataset.srZoomN)}">`,
      footer: '<button class="btn primary" data-close-modal>Close</button>' });
  }));
  const firstTab = root.querySelector('[data-sr-jump]');
  if (firstTab) firstTab.classList.add('on');
  if ('IntersectionObserver' in window) {
    const links = new Map([...root.querySelectorAll('[data-sr-jump]')].map((a) => [`sr-box-${a.dataset.srJump}`, a]));
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) { const a = links.get(entry.target.id); if (a) jumpTo(a); }
    }, { rootMargin: '-35% 0px -60% 0px' });
    root.querySelectorAll('.sr-sec').forEach((sec) => seen.observe(sec));
    /* The last section is too short to reach the middle of the screen: at
       the foot of the page it is the one being read. */
    const atFoot = () => {
      if (!document.body.contains(root)) { window.removeEventListener('scroll', atFoot); return; }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        const all = [...root.querySelectorAll('[data-sr-jump]')];
        if (all.length) jumpTo(all[all.length - 1]);
      }
    };
    window.addEventListener('scroll', atFoot, { passive: true });
  }
}

/* One player for the whole page: pressing a new line stops the last one, and
   Play all walks through the picture's sentences with a short pause between
   them and the sentence being spoken picked out. */
let srAudio = null;
let srRun = 0;
function srStop() {
  srRun += 1;
  if (srAudio) { try { srAudio.pause(); } catch { /* gone */ } }
  document.querySelectorAll('.sr-line.playing, .sr-line.loading').forEach((n) => n.classList.remove('playing', 'loading'));
  document.querySelectorAll('.sr-playall.on').forEach((b) => {
    b.classList.remove('on');
    b.innerHTML = `${svg.playFill}<span>${escapeHtml(b.dataset.label || 'Play all')}</span>`;
  });
}
function srPlay(lines, allButton = null) {
  srStop();
  const run = srRun;
  const queue = [...lines];
  if (allButton) { allButton.classList.add('on'); allButton.innerHTML = `${svg.stop}<span>Stop</span>`; }
  if (!srAudio) srAudio = new Audio();
  const next = () => {
    if (run !== srRun) return;
    const li = queue.shift();
    if (!li) { srStop(); return; }
    document.querySelectorAll('.sr-line.playing').forEach((n) => n.classList.remove('playing'));
    li.classList.add('loading');
    srAudio.onplaying = () => {
      if (run !== srRun) return;
      li.classList.remove('loading'); li.classList.add('playing');
      if (allButton) li.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    srAudio.onended = () => {
      if (run !== srRun) return;
      li.classList.remove('playing');
      if (queue.length) setTimeout(next, 500); else srStop();
    };
    /* A request dropped mid-way (a page restarting, a phone changing
       network) is tried again once, quietly, before anything is said. A
       load cut short by pressing another sentence is not an error at all. */
    let tries = 0;
    srAudio.onerror = () => {
      if (run !== srRun) return;
      if (srAudio.error && srAudio.error.code === 1) return;
      if (tries < 2) {
        tries += 1;
        setTimeout(() => {
          if (run !== srRun) return;
          srAudio.src = `/api/sraith/audio/${encodeURIComponent(li.dataset.audio)}.mp3?r=${tries}`;
          srAudio.defaultPlaybackRate = srAudio.playbackRate = sraithPrefs().slow ? 0.75 : 1;
          srAudio.play().catch(() => { /* onerror decides */ });
        }, 700 * tries);
        return;
      }
      srStop();
      showToast('That sentence did not play. Tap it again.', 'error');
    };
    srAudio.src = `/api/sraith/audio/${encodeURIComponent(li.dataset.audio)}.mp3`;
    // A new source resets the rate to the default, so both are set.
    srAudio.defaultPlaybackRate = srAudio.playbackRate = sraithPrefs().slow ? 0.75 : 1;
    srAudio.play().catch((error) => {
      if (run !== srRun || error?.name === 'AbortError') return;
      srStop();
      if (error?.name !== 'NotAllowedError') return; // a failed load is onerror's to retry
      showToast('Your browser held the sound back. Tap the sentence again.', 'error');
    });
  };
  next();
}
