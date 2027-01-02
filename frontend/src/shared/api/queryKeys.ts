export const QUERY_KEYS = {
  auth: {
    base: ['auth'] as const,
    me: () => [...QUERY_KEYS.auth.base, 'me'] as const,
  },

  post: {
    base: ['post'] as const,
    all: () => [...QUERY_KEYS.post.base, 'all'] as const,
    detail: (postId: number) => [...QUERY_KEYS.post.base, 'detail', postId] as const,
  },

  community: {
    base: ['community'] as const,
    posts: () => [...QUERY_KEYS.community.base, 'posts'] as const,
    post: (postId: number) => [...QUERY_KEYS.community.base, 'post', postId] as const,
  },

  pay: {
    base: ['pay'] as const,
    overview: (year: number) => [...QUERY_KEYS.pay.base, 'overview', year] as const,
    detail: (payId: number) => [...QUERY_KEYS.pay.base, 'detail', payId] as const,
  },

  schedule: {
    base: ['schedule'] as const,
    week: (year: number, week: number) =>
      [...QUERY_KEYS.schedule.base, 'week', year, week] as const,
    members: (year: number, week: number) =>
      [...QUERY_KEYS.schedule.base, 'members', year, week] as const,
    dayoffsBase: () => [...QUERY_KEYS.schedule.base, 'dayoffs'] as const,
    dayoffs: (status?: string) => [...QUERY_KEYS.schedule.base, 'dayoffs', 'list', status] as const,
    myDayoffs: () => [...QUERY_KEYS.schedule.base, 'dayoffs', 'my'] as const,
    adminDayoffs: () => [...QUERY_KEYS.schedule.base, 'dayoffs', 'admin'] as const,
    shiftsBase: () => [...QUERY_KEYS.schedule.base, 'shifts'] as const,
    shifts: () => [...QUERY_KEYS.schedule.base, 'shifts', 'list'] as const,
    myShifts: () => [...QUERY_KEYS.schedule.base, 'shifts', 'my'] as const,
    allShifts: () => [...QUERY_KEYS.schedule.base, 'shifts', 'all'] as const,
    adminShifts: () => [...QUERY_KEYS.schedule.base, 'shifts', 'admin'] as const,
    fixedDayoffsBase: () => [...QUERY_KEYS.schedule.base, 'fixed-dayoffs'] as const,
    myFixedDayoffs: () => [...QUERY_KEYS.schedule.base, 'fixed-dayoffs', 'my'] as const,
    adminFixedDayoffs: () => [...QUERY_KEYS.schedule.base, 'fixed-dayoffs', 'admin'] as const,
    calendarDayoffs: (year: number, month: number) =>
      [...QUERY_KEYS.schedule.base, 'dayoffs', 'calendar', year, month] as const,
    users: () => [...QUERY_KEYS.schedule.base, 'users'] as const,
  },

  admin: {
    base: ['admin'] as const,
    holidaysBase: () => [...QUERY_KEYS.admin.base, 'holidays'] as const,
    holidays: (year: number) => [...QUERY_KEYS.admin.base, 'holidays', year] as const,
    usersBase: () => [...QUERY_KEYS.admin.base, 'users'] as const,
    users: (params?: { q?: string; limit?: number; offset?: number }) =>
      [...QUERY_KEYS.admin.base, 'users', params] as const,
    userDetail: (memberId: number) => [...QUERY_KEYS.admin.base, 'users', memberId] as const,
    pendingUsers: () => [...QUERY_KEYS.admin.base, 'pending-users'] as const,
    insuranceRates: () => [...QUERY_KEYS.admin.base, 'insurance-rates'] as const,
    insuranceRateByYear: (year: number) =>
      [...QUERY_KEYS.admin.base, 'insurance-rates', year] as const,
    dashboard: (year: number, month: number) =>
      [...QUERY_KEYS.admin.base, 'dashboard', year, month] as const,
    monthlyAudience: (year: number, month: number) =>
      [...QUERY_KEYS.admin.base, 'monthly-audience', year, month] as const,
    currentDefaultWage: () => [...QUERY_KEYS.admin.base, 'current-default-wage'] as const,
    defaultWages: () => [...QUERY_KEYS.admin.base, 'default-wages'] as const,
    payDates: (year: number) => [...QUERY_KEYS.admin.base, 'pay-dates', year] as const,
    shiftPresets: () => [...QUERY_KEYS.admin.base, 'shift-presets'] as const,
    userPayrollHistory: (userId: number) =>
      [...QUERY_KEYS.admin.base, 'payroll-history', userId] as const,
    uniforms: () => [...QUERY_KEYS.admin.base, 'uniforms'] as const,
    uniformStock: () => [...QUERY_KEYS.admin.base, 'uniform-stock'] as const,
    dayoffSetting: () => [...QUERY_KEYS.admin.base, 'dayoff-setting'] as const,
    deletedUsers: () => [...QUERY_KEYS.admin.base, 'deleted-users'] as const,
    attendance: (month: string) => [...QUERY_KEYS.admin.base, 'attendance', month] as const,
    attendanceRounding: (month: string) =>
      [...QUERY_KEYS.admin.base, 'attendance-rounding', month] as const,
    attendanceIssuesAll: () => [...QUERY_KEYS.admin.base, 'attendance-issues'] as const,
    attendanceIssueSetting: () =>
      [...QUERY_KEYS.admin.base, 'attendance-issues', 'setting'] as const,
    attendanceIssues: (month: string) =>
      [...QUERY_KEYS.admin.base, 'attendance-issues', month] as const,
    auditLogs: (month: string) => [...QUERY_KEYS.admin.base, 'audit-logs', month] as const,
    broadcastContacts: () => [...QUERY_KEYS.admin.base, 'broadcast-contacts'] as const,
  },

  handover: {
    base: ['handover'] as const,
    lists: () => [...QUERY_KEYS.handover.base, 'list'] as const,
    list: (start: string, end: string) => [...QUERY_KEYS.handover.lists(), start, end] as const,
    admins: () => [...QUERY_KEYS.handover.base, 'admins'] as const,
    parts: () => [...QUERY_KEYS.handover.base, 'parts'] as const,
  },

  sharedFiles: {
    base: ['shared-files'] as const,
    list: () => [...QUERY_KEYS.sharedFiles.base, 'list'] as const,
    folders: () => [...QUERY_KEYS.sharedFiles.base, 'folders'] as const,
  },

  film: {
    base: ['film'] as const,
    list: () => [...QUERY_KEYS.film.base, 'list'] as const,
  },

  /** 지점 간 개발의뢰와 채팅 */
  branch: {
    base: ['branch'] as const,
    unread: () => [...QUERY_KEYS.branch.base, 'unread'] as const,
    requestLists: () => [...QUERY_KEYS.branch.base, 'requests'] as const,
    requests: (closed: boolean) => [...QUERY_KEYS.branch.requestLists(), closed] as const,
    request: (id: number) => [...QUERY_KEYS.branch.base, 'request', id] as const,
    rooms: () => [...QUERY_KEYS.branch.base, 'rooms'] as const,
    people: () => [...QUERY_KEYS.branch.base, 'people'] as const,
    messages: (threadId: number) => [...QUERY_KEYS.branch.base, 'messages', threadId] as const,
    // 파일은 바뀌지 않으므로 base 를 갱신할 때 다시 받지 않도록 따로 둔다
    file: (id: number) => ['branch-file', id] as const,
    photo: (filename: string) => ['branch-photo', filename] as const,
  },

  contract: {
    base: ['contract'] as const,
    list: () => [...QUERY_KEYS.contract.base, 'list'] as const,
    options: () => [...QUERY_KEYS.contract.base, 'options'] as const,
    seal: () => [...QUERY_KEYS.contract.base, 'seal'] as const,
    signatures: (id: number) => [...QUERY_KEYS.contract.base, 'signatures', id] as const,
    mine: () => [...QUERY_KEYS.contract.base, 'mine'] as const,
    sign: (token: string) => [...QUERY_KEYS.contract.base, 'sign', token] as const,
  },

  lostFound: {
    base: ['lost-found'] as const,
    staff: () => [...QUERY_KEYS.lostFound.base, 'staff'] as const,
    found: (done: boolean, q: string) => [...QUERY_KEYS.lostFound.base, 'found', done, q] as const,
    reports: (done: boolean, q: string) =>
      [...QUERY_KEYS.lostFound.base, 'reports', done, q] as const,
  },

  printout: {
    base: ['printout'] as const,
    usherMovies: () => [...QUERY_KEYS.printout.base, 'usher-movies'] as const,
    durations: () => [...QUERY_KEYS.printout.base, 'durations'] as const,
  },

  concession: {
    base: ['concession'] as const,
    vendors: () => [...QUERY_KEYS.concession.base, 'vendors'] as const,
    items: () => [...QUERY_KEYS.concession.base, 'items'] as const,
    orders: (month: string) => [...QUERY_KEYS.concession.base, 'orders', month] as const,
    pendingOrders: () => [...QUERY_KEYS.concession.base, 'orders', 'pending'] as const,
    recommendations: () => [...QUERY_KEYS.concession.base, 'recommendations'] as const,
    stock: (month: string) => [...QUERY_KEYS.concession.base, 'stock', month] as const,
    receipts: (month: string) => [...QUERY_KEYS.concession.base, 'receipts', month] as const,
    products: () => [...QUERY_KEYS.concession.base, 'products'] as const,
    sales: (month: string) => [...QUERY_KEYS.concession.base, 'sales', month] as const,
  },

  accounting: {
    base: ['accounting'] as const,
    distributors: () => [...QUERY_KEYS.accounting.base, 'distributors'] as const,
  },

  mypage: {
    base: ['mypage'] as const,
    profile: () => [...QUERY_KEYS.mypage.base, 'profile'] as const,
    attendance: (year: number, month: number) =>
      [...QUERY_KEYS.mypage.base, 'attendance', year, month] as const,
  },

  chat: {
    base: ['chat'] as const,
    rooms: () => [...QUERY_KEYS.chat.base, 'rooms'] as const,
    room: (roomId: number) => [...QUERY_KEYS.chat.base, 'room', roomId] as const,
    messages: (roomId: number) => [...QUERY_KEYS.chat.base, 'messages', roomId] as const,
    unread: () => [...QUERY_KEYS.chat.base, 'unread'] as const,
    users: (q: string) => [...QUERY_KEYS.chat.base, 'users', q] as const,
  },
} as const;
