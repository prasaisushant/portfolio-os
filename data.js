/* =============================================================================
   data.js  —  THE ONLY FILE YOU NEED TO EDIT TO UPDATE THE PORTFOLIO
   -----------------------------------------------------------------------------
   Every app (Files, Terminal, Resume, Stack Smash, Server Room, Browser, top bar…)
   renders from this object. Add an item to any list below and it shows up
   everywhere automatically. Field-by-field notes are next to each section.
   See README.md for examples.
   ============================================================================= */
window.PORTFOLIO = {

  /* ---------- who you are ---------- */
  profile: {
    name: 'Sushant Prasai',
    handle: 'sushant',                       // used in the shell prompt
    role: 'DevOps & Cloud Infrastructure Engineer',
    location: 'Kathmandu, Nepal',
    timezone: 'Asia/Kathmandu',              // top-bar clock
    tzLabel: 'NPT',
    status: 'Open to opportunities',
    email: 'sushant.prasai60@gmail.com',
    resumePdf: 'https://www.sushantprasai.com.np/resume.pdf',
    summary: 'DevOps and System Engineer with nearly 3 years of hands-on experience designing, automating and operating production infrastructure across AWS, Azure, DigitalOcean, VMware and Kubernetes. I care about CI/CD automation, high availability, observability and CIS hardening.',
    socials: [
      { label: 'GitHub', icon: '🐙', url: 'https://github.com/prasaisushant' },
      { label: 'LinkedIn', icon: '💼', url: 'https://www.linkedin.com/in/sushant-prasai-79391a218/' }
    ]
  },

  /* ---------- work history (newest first). end: null = "Present" ----------
     start/end use 'YYYY-MM'. stack: tags shown under the job.              */
  experience: [
    { company: 'Fenix Innovations', role: 'DevOps Engineer', start: '2026-06', end: null, location: 'Kathmandu, Nepal',
      points: [
        'Built and maintain CI/CD pipelines with Jenkins and GitLab CI for build, test, containerisation and deployment.',
        'Run self-hosted Proxmox infrastructure: VM orchestration, resource allocation and HA for core services.',
        'Designed dev / staging / production environments with drift control and release parity.',
        'Deploy apps on Docker and Kubernetes; zero-downtime blue/green releases.',
        'Centralised IAM via LDAP and internal DNS for service discovery.'],
      stack: ['Proxmox', 'GCP', 'Kubernetes', 'Terraform', 'Docker', 'Ansible', 'Prometheus', 'Grafana', 'Loki', 'AWS', 'Helm', 'pfSense', 'Ceph'] },
    { company: 'Hotstone Innovation (Jiwan Tech)', role: 'DevOps Engineer', start: '2026-03', end: '2026-05', location: 'Kathmandu, Nepal',
      points: [
        'Designed and ran Kubernetes infrastructure for web, mobile and backend services (Docker, Terraform, Ansible).',
        'Built CI/CD pipelines end to end: build → test → image → Kubernetes deploy.',
        'Automated AWS and DigitalOcean provisioning with Terraform; Helm with per-environment values.',
        'Monitoring and alerting with Prometheus, Grafana, Loki and Node Exporter.'],
      stack: ['Kubernetes', 'Terraform', 'Helm', 'AWS', 'DigitalOcean', 'Prometheus', 'Grafana'] },
    { company: 'Cloud Himalaya Pvt. Ltd.', role: 'Network & System Engineer', start: '2023-09', end: '2025-03', location: 'Kathmandu, Nepal',
      points: [
        'Ran VMware ESXi/vSphere production infrastructure: Linux VMs, networking, storage and security.',
        'Built a hardened Ubuntu VM template, raising its CIS Benchmark score from 45 to 83.',
        'Deployed Ceph distributed storage for redundancy and HA; managed NAS volumes and backups.',
        'Zabbix + Cacti monitoring with 99.9% reported uptime.',
        'Check Point, Fortinet and pfSense firewalls; IPsec, OpenVPN and WireGuard VPNs.'],
      stack: ['VMware', 'Ceph', 'Zabbix', 'Ansible', 'Wazuh', 'Fortinet', 'pfSense'] }
  ],

  education: [
    { school: "Tribhuvan University — St. Xavier's College", degree: 'B.Sc. Computer Science & Information Technology', start: '2020', end: '2024' }
  ],
  activities: [
    { title: 'Speaker, UbuCon Asia 2025', detail: 'Enhancing CIS Benchmark compliance for Ubuntu with Wazuh and Ansible.' }
  ],

  /* ---------- projects ----------
     id: folder name (lowercase, no spaces) · kind: k8s-style prefix shown in the terminal
     arch: architecture diagram as [label, emoji] steps · links: { live, repo } (optional)
     images: (optional) screenshots / photos for the Photos app, e.g.
             images: [{ src: 'images/2klips/dashboard.png', caption: 'Grafana dashboard after go-live' }]
             Put the files in the images/ folder (or use any https:// URL). No images → a generated poster is shown. */
  projects: [
    { id: '2klips', name: '2Klips Dating Platform', kind: 'deploy', icon: '💘', color: '#f06a5a', status: 'STABLE', year: 2026, role: 'Lead DevOps Engineer',
      summary: 'Planned and migrated a projected 500K-user social app to AWS.',
      description: 'Full cloud migration for a social dating platform targeting 500K+ users: multi-AZ VPC with public/private subnets, NAT gateways and ALB ingress; EKS with auto-scaling node groups via Terraform; zero-downtime blue/green deploys through GitHub Actions; RDS Aurora with failover, S3 + CloudFront for media, least-privilege IAM.',
      highlights: ['Provisioning time from days to ~12 minutes with Terraform modules', '99.95% uptime SLA through multi-AZ and automated failover', 'Pipeline runtime cut 40% with parallel GitHub Actions', '~22% lower monthly AWS spend through cost tagging'],
      stack: ['AWS EKS', 'GitHub Actions', 'Terraform', 'ArgoCD', 'CloudFront', 'IAM', 'VPC'],
      arch: [['Users', '📱'], ['CloudFront + ALB', '🌐'], ['EKS', '☸️'], ['Aurora', '🗄️'], ['GitHub Actions', '⚙️']],
      links: { live: 'https://2klips.com/' }, images: [] },
    { id: 'k8s-engine', name: 'K8s Management Engine', kind: 'svc', icon: '☸️', color: '#6cb6ff', status: 'PRODUCTION', year: 2025, role: 'Builder',
      summary: 'FastAPI multi-cluster dashboard for node scaling alerts and pod workload metrics.',
      description: 'A FastAPI tool to manage several Kubernetes clusters from one place: monitors node and image health, visualises cluster status and supports automated node scaling.',
      highlights: ['One pane of glass for multiple clusters', 'Node + image health monitoring', 'Automated node scaling hooks'],
      stack: ['Python', 'FastAPI', 'Kubernetes API', 'Jenkins'],
      arch: [['Operator UI', '🖥️'], ['FastAPI', '⚡'], ['K8s API ×N', '☸️'], ['Health checks', '💓'], ['Autoscale', '📈']], links: {}, images: [] },
    { id: 'cis-hardener', name: 'Ubuntu CIS Hardener', kind: 'cronjob', icon: '🛡️', color: '#57d98b', status: 'LIVE @ UBUCON25', year: 2025, role: 'Author & speaker',
      summary: 'Automated, repeatable OS hardening profiles, presented at UbuCon Asia 2025.',
      description: 'Ansible playbooks plus Wazuh SCA checks that harden Ubuntu to the CIS Benchmark. Took the VM template from a score of 45 to 83, and was presented on stage at UbuCon Asia 2025.',
      highlights: ['CIS score 45 → 83', 'Repeatable via Ansible', 'Presented at UbuCon Asia 2025'],
      stack: ['Ansible', 'Wazuh', 'Bash', 'Ubuntu'],
      arch: [['Ubuntu VM', '🐧'], ['Ansible', '🅰️'], ['Wazuh SCA', '🔍'], ['Score 83', '✅'], ['Golden image', '🏆']], links: {}, images: [] },
    { id: 'sabai-dammi', name: 'Sabai / Dammi Pipelines', kind: 'deploy', icon: '🛒', color: '#f5a25d', status: 'ROLLING_UPDATE', year: 2025, role: 'DevOps architect',
      summary: 'Deployment pipelines and multi-environment orchestration with container integrity checks.',
      description: 'DevOps architecture and CI/CD for two products: Docker image builds, Trivy scanning, Traefik routing and deployment workflows teams can run on their own.',
      highlights: ['Repeatable commit-to-prod path', 'Image scanning with Trivy', 'Multi-environment orchestration'],
      stack: ['Docker', 'GitHub Actions', 'Traefik', 'Trivy'],
      arch: [['git push', '🧑‍💻'], ['CI', '⚙️'], ['Trivy scan', '🔍'], ['Registry', '📦'], ['Traefik', '🚦']], links: {}, images: [] },
    { id: 'tshoot', name: 'tshoot', kind: 'bin', icon: '🩺', color: '#3fc9c9', status: 'v1.0.0', year: 2026, role: 'Author',
      summary: 'Zero-dependency Go TUI for instant Linux server diagnostics.',
      description: 'One dashboard for CPU, memory, disk, ports, containers and network on any Linux box. Single static Go binary, reads straight from /proc and the Docker API.',
      highlights: ['Zero dependencies, single binary', 'CPU, memory, disk, ports, containers, network', 'Released via GitHub Actions'],
      stack: ['Go', 'Linux /proc', 'Docker API', 'GitHub Actions'],
      arch: [['/proc', '🐧'], ['Go collectors', '🐹'], ['Docker API', '🐳'], ['TUI', '🖥️']], links: {}, images: [] },
    { id: 'squeeze', name: 'Squeeze', kind: 'svc', icon: '🗜️', color: '#3daee9', status: 'LIVE', year: 2026, role: 'Author',
      summary: 'Privacy-first, in-browser image compressor and converter.',
      description: 'Compress and convert JPEG, PNG and WebP entirely in the browser with the Canvas API. Files never leave the device; batch processing supported.',
      highlights: ['Nothing is uploaded', 'Batch compress + convert', 'Plain HTML/CSS/JS'],
      stack: ['HTML5', 'CSS3', 'JavaScript', 'Canvas API'],
      arch: [['Drop files', '📂'], ['Canvas API', '🎨'], ['Compress', '🗜️'], ['Download', '⬇️']],
      links: { live: 'https://squeeze.sushantprasai.com.np' }, images: [] }
  ],

  /* ---------- your other websites (Sites app) ----------
     sites open as a live preview in the Browser app; add embed: false to show an "Open site" card instead */
  websites: [
    { name: 'sushantprasai.com.np', url: 'https://www.sushantprasai.com.np', icon: '🖥️', desc: 'Current portfolio: the workspace engine.' },
    { name: 'v2.sushantprasai.com.np', url: 'https://v2.sushantprasai.com.np', icon: '🐧', desc: 'Current portfolio: the workspace engine.' },
    { name: 'Squeeze', url: 'https://squeeze.sushantprasai.com.np', icon: '🗜️', desc: 'In-browser image compressor. Nothing gets uploaded.' },
    { name: 'v1', url: 'https://v1.sushantprasai.com.np', icon: '🕰️', desc: 'Portfolio v1. Where it all started.' },
    { name: 'under', url: 'https://under.sushantprasai.com.np', icon: '🚧', desc: 'Under construction. Something is cooking.' },
    { name: '2Klips', url: 'https://2klips.com/', icon: '💘', desc: 'Platform I migrated to AWS EKS.' }
  ],

  /* ---------- home-screen folders ----------
     Each entry becomes a desktop/phone icon that opens the Files app at
     { place: id }. No extra app or renderer — files.js already handles it. */
  folders: [
    { id: 'experience', label: 'Experience',     sub: '~/Experience',     icon: '💼', color: '#6cb6ff' },
    { id: 'certs',      label: 'Certifications', sub: '~/Certifications', icon: '🎓', color: '#57d98b' },
    { id: 'skills',     label: 'Skills',         sub: '~/Skills',         icon: '🧰', color: '#3fc9c9' },
    { id: 'home',       label: 'My Files',       sub: '~/ (yours)',       icon: '🗂️', color: '#e8c468' },
  ],

  /* ---------- skills ----------
     cat: category · slug: Simple Icons slug for the logo (https://simpleicons.org)
     logo: (optional) any image URL, used instead of slug · neither? → the name is drawn on the sphere
     color: sphere colour · does: behaviour in Stack Smash (see list in apps/stacksmash.js).
     Leave `does` empty and one is picked from the category automatically.      */
  skills: [
    { name: 'Jenkins', cat: 'CI/CD', slug: 'jenkins', color: '#d33833', does: 'explode' },
    { name: 'GitHub Actions', cat: 'CI/CD', slug: 'githubactions', color: '#2088ff', does: 'pipeline' },
    { name: 'Ansible', cat: 'CI/CD', slug: 'ansible', color: '#ee0000', does: 'idempotent' },
    { name: 'Terraform', cat: 'CI/CD', slug: 'terraform', color: '#7b42bc', does: 'plan' },
    { name: 'ArgoCD', cat: 'CI/CD', slug: 'argo', color: '#ef7b4d', does: 'sync' },
    { name: 'Git', cat: 'CI/CD', slug: 'git', color: '#f05032', does: 'rewind' },
    { name: 'AWS', cat: 'Cloud', slug: '', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/amazonwebservices/amazonwebservices-plain.svg', color: '#ff9900', does: 'autoscale' },
    { name: 'Azure', cat: 'Cloud', slug: '', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/azure/azure-plain.svg', color: '#0078d4', does: 'float' },
    { name: 'DigitalOcean', cat: 'Cloud', slug: 'digitalocean', color: '#0080ff', does: 'dive' },
    { name: 'Oracle Cloud', cat: 'Cloud', slug: '', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/oracle/oracle-original.svg', color: '#c74634', does: 'oracle' },
    { name: 'VMware', cat: 'Cloud', slug: 'vmware', color: '#607078', does: 'snapshot' },
    { name: 'OpenStack', cat: 'Cloud', slug: 'openstack', color: '#ed1944', does: 'snapshot' },
    { name: 'cPanel', cat: 'Cloud', slug: 'cpanel', color: '#ff6c2c', does: 'snapshot' },
    { name: 'Kubernetes', cat: 'Containers', slug: 'kubernetes', color: '#326ce5', does: 'replicate' },
    { name: 'Docker', cat: 'Containers', slug: 'docker', color: '#2496ed', does: 'containerize' },
    { name: 'Helm', cat: 'Containers', slug: 'helm', color: '#0f1689', does: 'vortex' },
    { name: 'Prometheus', cat: 'Observability', slug: 'prometheus', color: '#e6522c', does: 'scrape' },
    { name: 'Grafana', cat: 'Observability', slug: 'grafana', color: '#f46800', does: 'trails' },
    { name: 'Loki', cat: 'Observability', slug: '', color: '#f2cc0c', does: 'logs' },
    { name: 'Zabbix', cat: 'Observability', slug: '', color: '#d40000', does: 'logs' },
    { name: 'Cacti', cat: 'Observability', slug: '', color: '#3a7d44', does: 'logs' },
    { name: 'CloudWatch', cat: 'Observability', slug: '', color: '#ff4f8b', does: 'logs' },
    { name: 'Wazuh', cat: 'Security', slug: '', color: '#3595f9', does: 'scan' },
    { name: 'Trivy', cat: 'Security', slug: 'trivy', color: '#1904da', does: 'scan' },
    { name: 'CIS Hardening', cat: 'Security', slug: '', color: '#2c5f7c', does: 'shield' },
    { name: 'Check Point', cat: 'Security', slug: '', color: '#e5007d', does: 'firewall' },
    { name: 'Fortinet', cat: 'Security', slug: 'fortinet', color: '#ee3124', does: 'firewall' },
    { name: 'OPNsense', cat: 'Security', slug: 'opnsense', color: '#d94f00', does: 'firewall' },
    { name: 'Python', cat: 'Languages', slug: 'python', color: '#3776ab', does: 'slither' },
    { name: 'FastAPI', cat: 'Languages', slug: 'fastapi', color: '#009688', does: 'dash' },
    { name: 'JavaScript', cat: 'Languages', slug: 'javascript', color: '#f7df1e', does: 'nan' },
    { name: 'Go', cat: 'Languages', slug: 'go', color: '#00add8', does: 'goroutines' },
    { name: 'Bash', cat: 'Languages', slug: 'gnubash', color: '#4eaa25', does: 'shockwave' },
    { name: 'Ubuntu', cat: 'OS', slug: 'ubuntu', color: '#e95420', does: 'penguin' },
    { name: 'RHEL', cat: 'OS', slug: 'redhat', color: '#ee0000', does: 'penguin' },
    { name: 'Linux', cat: 'OS', slug: 'linux', color: '#fcc624', does: 'penguin' },
    { name: 'Windows Server', cat: 'OS', slug: '', logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/windows11/windows11-original.svg', color: '#0078d6', does: 'update' },
    { name: 'Nginx', cat: 'Networking', slug: 'nginx', color: '#009639', does: 'balance' },
    { name: 'Apache', cat: 'Networking', slug: 'apache', color: '#d22128', does: 'balance' },
    { name: 'HAProxy', cat: 'Networking', slug: '', color: '#106da9', does: 'balance' },
    { name: 'TCP/IP', cat: 'Networking', slug: '', color: '#454545', does: 'ping' },
    { name: 'Traefik', cat: 'Networking', slug: 'traefikproxy', color: '#24a1c1', does: 'balance' }
  ],

  /* ---------- certifications ---------- */
  certs: [
    { name: 'Solutions Architect – Associate', code: 'SAA-C03', issuer: 'Amazon', year: 2024, verify: 'https://cp.certmetrics.com/amazon/en/public/verify/credential/6e0b2671dfa2420f9262e4334d04c170' },
    { name: 'Azure Developer Associate', code: 'AZ-204', issuer: 'Microsoft', year: 2024, verify: 'https://learn.microsoft.com/en-us/users/sushantprasai-3651/credentials/9d9afd8aa70c32e8' },
    { name: 'Azure Fundamentals', code: 'AZ-900', issuer: 'Microsoft', year: 2023, verify: 'https://learn.microsoft.com/api/credentials/share/en-us/Sushantprasai-3651/44F9FE0EAA67244C' },
    { name: 'Security, Compliance & Identity Fundamentals', code: 'SC-900', issuer: 'Microsoft', year: 2023, verify: 'https://learn.microsoft.com/en-us/users/Sushantprasai-3651/credentials/BC0323D75196DF65' },
    { name: 'OCI DevOps Professional', code: 'OCI-2025', issuer: 'Oracle', year: 2025, verify: 'https://catalog-education.oracle.com/ords/certview/sharebadge?id=3E31F653D8FA3427F3939AD755E5FB2D5DEA992CB85F645FA7484B721D07D5EF' },
    { name: 'OCI Foundations Associate', code: 'OCI-2025', issuer: 'Oracle', year: 2025, verify: 'https://catalog-education.oracle.com/ords/certview/sharebadge?id=20EEF178F6ED49A6EF85DC6B0649F7AE4322C7A6E19A6CABF4D456680ADDBDFA' },
    { name: 'OCI AI Foundations Associate', code: 'OCI-2025', issuer: 'Oracle', year: 2025, verify: 'https://catalog-education.oracle.com/ords/certview/sharebadge?id=BAF65F5F352C0BD225D05146BBE8CDF9B549B8A771F6E3FCACEDC13D5705AC1C' },
    { name: 'Data Platform Foundations Associate', code: 'OCI-2025', issuer: 'Oracle', year: 2025, verify: 'https://catalog-education.oracle.com/ords/certview/sharebadge?id=3E31F653D8FA3427F3939AD755E5FB2DB3270874231645900BB8230B060C1045' },
    { name: 'ACE Associate (MCNA)', code: 'ACE', issuer: 'Aviatrix', year: 2024, verify: 'https://www.credly.com/badges/1b164008-6825-477e-9f7d-d7f637c9bd59/linked_in_profile' },
    { name: 'cPanel Professional Certification', code: 'CPP', issuer: 'cPanel', year: 2023, verify: 'https://university.cpanel.net/certificate/21b2a178-e5b7-4743-92cd-34d883ea39ae/' },
    { name: 'cPanel & WHM Administrator', code: 'CWA', issuer: 'cPanel', year: 2023, verify: 'https://university.cpanel.net/certificate/c447885c-9ffe-4b5a-a5fb-d673dd484814/' },
    { name: 'Engineer – Docker (Level 1)', code: 'KKE', issuer: 'KodeKloud', year: 2023, verify: 'https://engineer.kodekloud.com/certificate-verification/307b85e6-e813-4adb-b4a6-51a3997338fb' },
    { name: 'Engineer – Git (Level 1)', code: 'KKE', issuer: 'KodeKloud', year: 2023, verify: 'https://engineer.kodekloud.com/certificate-verification/713b7e4e-a550-47d3-bb09-4ba8fcea984e' },
    { name: 'Engineer – Jenkins (Level 1)', code: 'KKE', issuer: 'KodeKloud', year: 2023, verify: 'https://engineer.kodekloud.com/certificate-verification/0ca82960-3292-4812-a4a5-5009c7ca244f' },
    { name: 'Engineer – Linux (Level 1)', code: 'KKE', issuer: 'KodeKloud', year: 2023, verify: 'https://engineer.kodekloud.com/certificate-verification/e029a9f3-ad14-40e2-aae8-52ef8ebb81a3' }
  ],

  /* ---------- visitor IP in the journal (looked up in the visitor's own browser, shown only to them) ---------- */
  visitorIp: { enabled: true, lookups: ['https://ipapi.co/json/', 'https://api.ipify.org?format=json'] },

  /* ---------- extra terminal commands (no code needed) ----------
     'command': 'output text'. Lines starting with '#' are highlighted.       */
  commands: {
    'momo': '🥟 Fuel source detected. CPU boosted to 4.20GHz.',
    'coffee': '☕ brewing… done. Please do not unplug the coffee machine.',
    'dog': '🐕 woof. (Kubi says hi. Kubi is a good boy.)'
  },

  /* ---------- pit-wall radio messages (random notifications) ---------- */
  radio: [
    'Box box. Pod OOMKilled, pit this lap for more memory.',
    'DRS enabled: Deployment Rollout Speed +30%.',
    'Safety car deployed: traffic shifted to the canary.',
    'Tyre deg is high. So is the memory leak in prod.',
    'We are checking… (it was DNS)',
    'Plan B. Plan B. Rolling back to the last good image.',
    'Copy. P1 on the recruiter\'s shortlist, keep pushing.'
  ]
};
