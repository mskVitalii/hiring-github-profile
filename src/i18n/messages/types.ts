import type { Plural } from '../index';

/**
 * The shape every locale's messages follow (English is the reference).
 * Plain data only — strings with {placeholders} and plural objects — so the
 * page's messages can be passed to the React island as props.
 *
 * Placeholders are filled by fmt()/plural() from src/i18n; `<b>…</b>` in a
 * string marked "rich" renders as <strong>.
 */
export interface AppMessages {
  app: {
    subtitle: string;
    /** Browser tab title after a scan: {name} */
    pageTitle: string;
    loadingResults: string;
    somethingWrong: string;
    patExpired: string;
    oauthExpired: string;
    dismiss: string;
    dataFrom: string;
    githubApi: string;
    rateLimit: string;
    likeIt: string;
    starIt: string;
    recommend: string;
    linkCopied: string;
    shared: string;
    /** Share sheet text; {url} on its own line */
    shareText: string;
    privacy: string;
    cookies: string;
    developers: string;
    /** Footer link to /languages */
    languages: string;
    /** Label of the language switcher */
    language: string;
    consent: string;
    decline: string;
    accept: string;
  };
  search: {
    placeholder: string;
    inputLabel: string;
    scan: string;
    scanning: string;
    includeArchived: string;
  };
  progress: {
    user: string;
    repos: string;
    languages: string;
    trees: string;
    manifests: string;
    analyzing: string;
  };
  token: {
    emptyError: string;
    rejectedError: string;
    addTitle: string;
    addButton: string;
    activeTitle: string;
    activeButton: string;
    heading: string;
    withoutLabel: string;
    withoutText: string;
    withLabel: string;
    withText: string;
    add: string;
    validating: string;
    cancel: string;
    createLink: string;
    step1: string;
    /** rich */
    step2: string;
    /** rich */
    step3: string;
    step4: string;
    storedNote: string;
    activeValid: string;
    activeLimit: string;
    activeLimitSuffix: string;
    remove: string;
    close: string;
  };
  login: {
    connected: string;
    disconnect: string;
    disconnecting: string;
    checking: string;
    login: string;
  };
  userCard: {
    /** {login} */
    avatarAlt: string;
    /** {n} */
    repos: Plural;
    /** {repos} (already pluralized), {deep} */
    deep: string;
    /** {repos} */
    basic: string;
  };
  skills: {
    hint: string;
    sources: {
      manifest: string;
      language: string;
      files: string;
      compose: string;
      topic: string;
      description: string;
      implied: string;
    };
    /** {n} */
    repos: Plural;
    /** {repos} (already pluralized), {via} */
    tooltip: string;
  };
  customize: {
    heading: string;
    reset: string;
    header: string;
    title: string;
    noTitle: string;
    showIntro: string;
    showCard: string;
    showFooter: string;
    badges: string;
    show: string;
    style: string;
    badgeStyles: { 'flat-square': string; flat: string; 'for-the-badge': string; plastic: string };
    languageSuffix: string;
    frameworkLanguages: { auto: string; always: string; never: string };
    minRepos: string;
    projects: string;
    group: string;
    groupBy: { project: string; skill: string; none: string };
    layout: string;
    layouts: { list: string; table: string };
    sort: string;
    sorts: { composite: string; stars: string; updated: string };
    limit: string;
    all: string;
    projectDetails: string;
    showStack: string;
    showDescription: string;
    showStars: string;
    showDemo: string;
    showTopics: string;
    showArchivedBadge: string;
    skipArchived: string;
    addSkill: string;
    skillPlaceholder: string;
    skillName: string;
    skillCategory: string;
    autoCategory: string;
    add: string;
    /** {name} */
    remove: string;
  };
  projects: {
    heading: string;
    /** {shown}, {total} */
    count: string;
    filter: string;
    filterLabel: string;
    enableAll: string;
    onlyActive: string;
    disableAll: string;
    archived: string;
    /** {n} = number of techs, {stars} */
    stats: Plural;
  };
  preview: {
    preview: string;
    markdown: string;
    copy: string;
    copied: string;
    finalStep: string;
    copiedInfo: string;
    star: string;
    checking: string;
    openEditor: string;
    openRepo: string;
    notFound: string;
    /** {login} */
    step1: string;
    step2: string;
    step3: string;
    createRepo: string;
    verifyFailed: string;
    close: string;
  };
  about: {
    /** Heading of the summary card: {name} */
    about: string;
    projects: string;
    faq: string;
    source: string;
    /** {date} */
    sourceDate: string;
    /** {n} */
    stars: Plural;
    /** Followed by links to the language pages: "Famous programmers who write C, Rust" */
    languagePages: string;
  };
  stackCard: {
    heading: string;
    intro: string;
    theme: string;
    themes: { dark: string; light: string; auto: string };
    htmlHint: string;
    copy: string;
    copied: string;
    /** {login} */
    previewAlt: string;
  };
  gallery: {
    heading: string;
    /** aria-label: {name}, {subscribers} (e.g. "1.2M") */
    youtube: string;
    /** Group titles, keyed by the English title in src/lib/gallery.ts */
    groups: Record<string, string>;
    /**
     * Native spelling of a name, keyed by GitHub login — only where a
     * well-known one exists (e.g. Russian names of Russian-speaking creators)
     */
    names: Record<string, string>;
    /** "Known for" line, keyed by GitHub login; product names stay as-is */
    taglines: Record<string, string>;
  };
  /** Skill category names, keyed by the English name in the catalog */
  categories: Record<string, string>;
  /**
   * Sentences about a developer (summary + FAQ). Each one names the person and
   * stands on its own, so it can be quoted alone. Placeholders: {name},
   * {login}, {tagline}, {taglineLower} (first letter lowercased when it starts
   * with a translated word, not a product name), {repos}, {stars}, {list},
   * {projects}, {source}, {date}, {language}, {share}, {category}, {skills},
   * {repo}, {description}.
   */
  profile: {
    languageShare: string;
    publicRepos: Plural;
    stars: Plural;
    intro: string;
    introTagline: string;
    reposCount: string;
    reposStars: string;
    languages: string;
    stack: string;
    stackItem: string;
    stackSeparator: string;
    topProjects: string;
    source: string;
    sourceAsOf: string;
    whoQ: string;
    whoA: string;
    whoATagline: string;
    whoLogin: string;
    whoLoginProjects: string;
    languagesQ: string;
    languagesA: string;
    toolsQ: string;
    toolsA: string;
    projectsQ: string;
    /** {list} = the repo lines joined by repoSeparator */
    projectsA: string;
    repoStars: string;
    repoDescription: string;
    repoSeparator: string;
    activeQ: string;
    activeA: string;
  };
}

/** Server-only texts: page metadata, /developers, Markdown profiles */
export interface SiteMessages {
  layout: {
    title: string;
    description: string;
  };
  home: {
    /** JSON-LD name of the gallery list */
    galleryList: string;
  };
  profilePage: {
    /** {name}, {skills} */
    title: string;
    /** {name} */
    titleNoSkills: string;
    /** Meta description when there is no scan yet: {name} */
    description: string;
    breadcrumbDevelopers: string;
  };
  developers: {
    title: string;
    h1: string;
    /** {n} = number of developers */
    intro: Plural;
    /** {n} */
    description: Plural;
    byLanguage: string;
    /** {language} */
    langLead: string;
    /** Link to a language page: "Famous {language} programmers" */
    langHeading: string;
    developer: string;
    knownFor: string;
    langs: string;
    projects: string;
    /** {date} */
    updated: string;
    method: string;
  };
  /**
   * /languages and /languages/<slug>: famous programmers per programming
   * language. {language} is inserted undeclined (like {name}).
   */
  languages: {
    /** <title>: {language} */
    pageTitle: string;
    /** H1: "Famous {language} programmers" */
    heading: string;
    /** Meta description: {n} developers, {language}, {names} (first three) */
    description: Plural;
    /** Quotable summary: {language}, {names} ("A (creator of X), B (…) and C") */
    summary: string;
    /** {n} developers, {language} */
    intro: Plural;
    /** {share} (number), {language} */
    share: string;
    /** No share data: {n} repositories, {language} */
    shareRepos: Plural;
    /** {language} */
    reposIn: string;
    knownFor: string;
    related: string;
    /** {language} */
    relatedLead: string;
    /** {date} */
    asOf: string;
    method: string;
    profileLink: string;
    allLanguages: string;
    indexTitle: string;
    indexHeading: string;
    /** {n} languages */
    indexDescription: Plural;
    indexIntro: string;
    /** {n} developers */
    developerCount: Plural;
    indexEmpty: string;
    /** Breadcrumb / navigation */
    developers: string;
    languages: string;
  };
  markdown: {
    links: string;
    profilePage: string;
    languages: string;
    /** {n} */
    repos: Plural;
    technologies: string;
    popular: string;
    faq: string;
    /** {site}, {url} */
    source: string;
    /** {date}, {site}, {url} */
    sourceDate: string;
  };
}

export interface Messages {
  app: AppMessages;
  site: SiteMessages;
}
