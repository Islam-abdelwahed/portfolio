// Everything the site says lives here. Edit this file to update the portfolio.

const GH = 'https://github.com/Islam-abdelwahed';

export const profile = {
  name: 'Islam Elsayed',
  fullName: 'Islam Elsayed Mohamed',
  initials: 'IE',
  role: 'Backend Developer',
  location: 'Cairo, Egypt',
  email: 'islamabdelwahed61@gmail.com',
  phone: '+20 115 678 5602',
  phoneHref: 'tel:+201156785602',
  /** The CV on Drive as of the last build: used only until, or if, cvApi does not answer. */
  cv: 'https://drive.google.com/file/d/1TRsdconRcuJGt0i1RDpwBY4vnQPQ2b6a/view',
  /** Answers { url } for the newest PDF in the CV folder on Drive; the link above is the fallback. */
  cvApi: 'https://script.google.com/macros/s/AKfycbwFpRN1Nkqutm3OpcoK-bt8hfozT-f5tFJaNIO5DomzdxGzGHOc1FKVz2-5qtBYbOs/exec?endpoint=cv',
  github: GH,
  linkedin: 'https://linkedin.com/in/islamelsayed0',
  heroLine:
    'Backend developer. I build the servers behind the app, and I keep them running: APIs, queues, payments and the infrastructure under them.',
  now: 'Now: backend at Park, a ride-hailing platform in production.',
  about:
    'I specialise in Node.js and TypeScript, and I like the parts of a system nobody sees until they break. I design REST APIs and microservices on PostgreSQL and MongoDB, put queues and caches in front of heavy workloads, and connect backends to embedded and IoT devices, from the edge to the cloud.',
  stats: [
    { value: '3.6', unit: '/4.0', label: 'GPA, B.Sc. with honors' },
    { value: '50', unit: '', label: 'public repos on GitHub' },
    { value: '5', unit: '', label: 'competition results' },
  ],
  otherLinks: [
    { label: 'Upwork', href: 'https://www.upwork.com/freelancers/~01b2a478d4b0aceee6' },
    { label: 'Mostaql', href: 'https://mostaql.com/u/IslamAbdelwahed' },
    { label: 'Khamsat', href: 'https://khamsat.com/user/islam_abdelwahed' },
    { label: 'Wuzzuf', href: 'https://wuzzuf.net/me/islam-elsayed' },
  ],
};

export const park = {
  role: 'Backend Developer',
  place: 'Park',
  note: 'Ride-hailing platform, in production',
  range: 'Aug 2026 – Present',
  intro:
    'I build and run the core backend services: NestJS and TypeScript on PostgreSQL, Redis and Kafka/MQTT. Four parts of it, in the order a ride meets them.',
  // cam = the station in the 3D room this card stops at
  systems: [
    {
      cam: 3,
      path: 'park/dispatch',
      title: 'Live matching and dispatch',
      stake: 'A lost location update is a lost ride.',
      points: [
        'Designed real-time captain–rider matching with a multi-offer dispatch system.',
        'Demand-based surge pricing on an H3 hexagonal grid.',
        'Push notifications through Firebase Cloud Messaging and transactional email, across the APIs, the admin dashboard and the Flutter apps.',
      ],
      stack: ['NestJS', 'Kafka', 'MQTT', 'Redis', 'PostgreSQL', 'H3', 'FCM'],
    },
    {
      cam: 5,
      path: 'park/access',
      title: 'Access and security',
      stake: 'Every sensitive action leaves a trace.',
      points: [
        'Keycloak authentication and role-based access control for the internal admin dashboard.',
        'Audit logging for sensitive actions.',
        'Led a security hardening effort, including field-level encryption and rate limiting.',
      ],
      stack: ['Keycloak', 'RBAC', 'Audit logs', 'Encryption', 'Rate limiting'],
    },
    {
      cam: 6,
      path: 'park/deploy',
      title: 'Kubernetes and delivery',
      stake: 'It is not allowed to go down.',
      points: [
        'Migrated the platform from Docker Compose to Kubernetes, and operate it there.',
        'Built and fixed the CI/CD deploy pipelines with GitHub Actions.',
        'Manage infrastructure and secrets with Terraform.',
      ],
      stack: ['Kubernetes', 'Docker', 'GitHub Actions', 'Terraform'],
    },
    {
      cam: 8,
      path: 'park/payments',
      title: 'Payments and the ledger',
      stake: 'Money moves both ways, and every pound has to add up.',
      points: [
        'Stripe card payments: authorize-then-capture, refunds and admin reconciliation.',
        'A wallet and ledger system for cash settlements and captain payouts.',
      ],
      stack: ['Stripe', 'PostgreSQL', 'Ledger'],
    },
  ],
};

export const earlier = {
  role: 'Backend Developer',
  place: 'VCentral Solutions',
  note: 'Saudi Arabia',
  range: '2024 – 2025',
  text: 'Built a secure Node.js backend with REST APIs and MongoDB for a Saudi startup, cutting response latency and feeding its internal web and mobile apps.',
};

export const education = [
  {
    title: 'Information Technology Institute (ITI)',
    detail: 'Professional Development & BI CRM track. Graduation project: Inboxa.',
    range: 'Oct 2025 – Aug 2026',
  },
  {
    title: 'B.Sc. Computer Science, Zagazig University',
    detail: 'GPA 3.6/4.0, with honors. Graduation project: SAMS.',
    range: 'Sep 2021 – Jul 2025',
  },
];

export const volunteering = 'IEEE Robotics & Automation Society · EGI · Google DSC Zagazig';

export const projects = [
  {
    name: 'FinTech Wallet',
    cam: 9,
    kind: 'Wallet and transaction system',
    context: 'Open source · 8 stars',
    href: `${GH}/FinTech-Wallet`,
    summary:
      'A digital wallet backend split into services for auth, balances, transfers and compliance, wired together with events. The same problem as Park\'s payments: money that must never go missing.',
    points: [
      'Kafka for events, gRPC between services, Redis for caching and token blacklisting.',
      'KYC workflows with file uploads and async processing, tiered access, ledgers and audits.',
    ],
    stack: ['NestJS', 'TypeScript', 'PostgreSQL', 'Kafka', 'Redis', 'Bull', 'gRPC', 'JWT'],
    metrics: [],
  },
  {
    name: 'Inboxa',
    cam: 10,
    kind: 'AI-powered recruitment platform (ATS)',
    context: 'ITI graduation project, built in a team',
    href: `${GH}/Inboxa`,
    summary:
      'A multi-tenant hiring platform: job publishing, AI resume parsing, candidate scoring, pipelines and interviews.',
    points: [
      'Gmail and Outlook integration with background inbox sync, plus sending through Gmail, Outlook and SMTP with templates and AI drafts.',
      'Interview scheduling, AI-generated questions and a candidate mock-interview flow.',
    ],
    stack: ['.NET 10', 'ASP.NET Core', 'EF Core', 'SQL Server', 'Angular', 'CQRS', 'SignalR', 'Qdrant', 'Groq'],
    metrics: [],
  },
  {
    name: 'SAMS',
    cam: 11,
    kind: 'Video analysis for school surveillance',
    context: 'B.Sc. graduation project · Best Idea Award, MIE 2025',
    href: `${GH}/SAMS`,
    summary:
      'Distributed real-time surveillance with AI running on edge devices and a queue-driven backend behind them.',
    points: [
      'Hybrid local and cloud storage, with TTL cleanup to keep it cheap.',
    ],
    stack: ['Node.js', 'TypeScript', 'Jetson Nano', 'MongoDB', 'Redis', 'BullMQ'],
    metrics: [
      { value: '85%', label: 'faster incident response' },
      { value: '500+', label: 'clips a day' },
      { value: '40%', label: 'lower storage cost' },
      { value: '2TB+', label: 'across 50+ devices' },
    ],
  },
];


export const moreRepos = [
  { name: 'Distributed-Rate-Limiter', lang: 'TypeScript' },
  { name: 'E2E-encrypted-chat-app', lang: 'TypeScript' },
  { name: 'load-balancer-service', lang: 'JavaScript' },
  { name: 'URL-Shorten', lang: 'TypeScript' },
  { name: 'DB-Engine', lang: 'C++' },
  { name: 'Focus-tool', lang: 'Go' },
  { name: 'TagScope', lang: 'TypeScript' },
  { name: 'Safe_Steer', lang: 'C++' },
].map((r) => ({ ...r, href: `${GH}/${r.name}` }));

export const skills = [
  { group: 'Languages', items: ['TypeScript', 'JavaScript', 'C#', 'SQL', 'C / C++'] },
  {
    group: 'Backend & APIs',
    items: ['Node.js', 'NestJS', 'Express', 'ASP.NET Core', 'EF Core', 'REST', 'WebSockets', 'Microservices', 'BullMQ'],
  },
  { group: 'Data', items: ['PostgreSQL', 'MongoDB', 'SQL Server', 'MySQL', 'Redis'] },
  { group: 'Messaging', items: ['Kafka', 'gRPC', 'MQTT', 'Event-driven design'] },
  { group: 'Cloud & DevOps', items: ['Docker', 'Kubernetes', 'Terraform', 'GitHub Actions', 'Azure basics'] },
  {
    group: 'Practices',
    items: ['Clean Code', 'SOLID', 'Design patterns', 'TDD', 'Secure coding', 'Swagger / OpenAPI', 'Agile'],
  },
];

export const languages = 'Arabic (native) · English (very good)';

// `photo` names the framed picture in the room that the camera walks up to (see scene.ts).
export const achievements = [
  { year: '2025', title: 'Best Idea Award', detail: 'Made in Egypt (MIE) Graduation Projects Competition', photo: 'mie1' },
  { year: '2025', title: 'Semi-finalist', detail: 'Egypt IoT & AI Challenge', photo: 'c_iot' },
  { year: '2024', title: 'Local & Global nominee', detail: 'NASA Space Apps Cairo', photo: 'nasa2' },
  { year: '2024', title: 'Semi-finalist', detail: 'Egypt Rally, with national startup recognition', photo: 'rally1' },
  { year: '2023', title: '2nd place', detail: 'Generation Z Entrepreneurs Business Strategy Hackathon', photo: 'nile' },
];

// One entry per page section, in order. `cmd` is the shell line shown in each
// card's title bar; `label` is the name in the nav and the progress rail.
export const stops = [
  { id: 'hello', cmd: 'ssh islam@prod', label: 'Hello' },
  { id: 'about', cmd: 'cat about.md', label: 'About' },
  { id: 'park', cmd: 'kubectl get all -n park', label: 'Park' },
  { id: 'projects', cmd: 'ls ~/projects', label: 'Projects' },
  { id: 'skills', cmd: 'cat stack.yml', label: 'Skills' },
  { id: 'awards', cmd: 'cat awards.log', label: 'Awards' },
  { id: 'contact', cmd: 'curl -X POST /contact', label: 'Contact' },
];
