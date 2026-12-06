(() => {
  'use strict';
  const root = document.querySelector('#dashboardTab');
  if (!root) return;
  const get = id => document.getElementById(id);
  // Decorative line icons leave button names and permission checks intact.
  const paths = {
    dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    projects:'M2 19V5h7l2 3h9v3 M2 19l3-8h17l-3 8z',
    published:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M7 12l3 3 7-7',
    drafts:'M5 2h9l5 5v15H5z M14 2v6h5',
    content:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
    leads:'M2 4h20v16H2z M2 6l10 8 10-8',
    analytics:'M4 20v-8m8 8V4m8 16V9',
    visitors:'M2 19l7-9 5 5 8-11m-7 0h7v7',
    homepage:'M2 4h20v14H2z M12 18v4m-4 0h8',
    skills:'M12 2l10 6-10 6L2 8z M2 12l10 6 10-6M2 16l10 6 10-6',
    preview:'M1 12Q12-5 23 12 12 29 1 12z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    add:'M12 2v20M2 12h20',
    whatsapp:'M12 2L1 21h22z M12 9v5m0 3v.5',
    database:'M3 6a9 4 0 1 0 18 0 9 4 0 1 0-18 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
    storage:'M2 14l3-10h14l3 10v6H2z M2 14h20M6 17h1m3 0h1',
    sync:'M21 4v6h-6M3 20v-6h6M4 9a9 9 0 0 1 17 1M3 14a9 9 0 0 0 17 1',
    account:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2c0-7 16-7 16 0v2',
    logout:'M10 3H3v18h7M9 12h13m-5-5 5 5-5 5',
    media:'M2 4h20v16H2z M2 17l6-6 4 4 4-5 6 7M15 8h.1',
    imports:'M12 16V2m-5 5 5-5 5 5M3 15v6h18v-6',
    navigation:'M9 2h6v6H9z M12 8v4M5 16v-4h14v4M2 16h6v6H2z M16 16h6v6h-6z',
    settings:'M3 6h5m4 0h9M3 18h10m4 0h4M8 3h4v6H8z M13 15h4v6h-4z',
    seo:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 7 7'
  };
  const icon = name => '<svg class="cms-line-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"><path d="' + paths[name] + '"/></svg>';
  const aliases = {'production-navigation':'navigation','homepage-studio':'skills','preview-site':'preview',
    'new-project':'add','new-content':'drafts',brands:'skills',operations:'sync',motion:'visitors','creative-tools':'media'};
  function decorateNavigation() {
    document.querySelectorAll('.admin-sidebar .side-btn').forEach(button => {
      if (button.querySelector('.cms-line-icon')) return;
      const key = button.dataset.tab || button.dataset.quick || button.id;
      button.insertAdjacentHTML('afterbegin', icon(aliases[key] || (paths[key] ? key : 'settings')));
    });
  }
  const sidebar = document.querySelector('.admin-sidebar');
  if (sidebar) {
    decorateNavigation();
    // Optional CMS modules add or relabel links after the first dashboard render.
    new MutationObserver(decorateNavigation).observe(sidebar, {childList:true, subtree:true});
  }
  root.querySelectorAll('.dash-actions [data-quick]').forEach(button => {
    button.insertAdjacentHTML('afterbegin', icon(aliases[button.dataset.quick]));
  });
  get('dashboardRefresh').firstElementChild.outerHTML = icon('sync');
  for (const [id,name] of Object.entries({dashProjects:'projects',dashPublished:'published',dashDrafts:'drafts',dashContent:'content',dashInquiries:'leads',dashVisitors:'visitors'})) {
    get(id).previousElementSibling.insertAdjacentHTML('afterbegin', icon(name));
  }
  const format = new Intl.NumberFormat();
  const shortDate = new Intl.DateTimeFormat(undefined, {dateStyle:'medium'});
  const dateTime = new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeStyle:'short'});
  const note = message => '<p class="notice">' + esc(message) + '</p>';
  const time = value => value ? dateTime.format(new Date(value)) : '—';
  const item = (title, description, action, label, symbol = aliases[action] || action) =>
    '<div class="dashboard-row">' + (symbol ? icon(symbol) : '') + '<div><strong>' + esc(title) + '</strong><small>' + esc(description) +
    '</small></div>' + (action ? '<button type="button" class="admin-btn" data-dashboard-action="' + action + '">' + label + ' →</button>' : '') + '</div>';
  const metric = (id, value) => { get(id).textContent = value == null ? '—' : format.format(value); };
  let revision = 0;

  function projectCover(value) {
    if (!value) return '';
    try {
      const url = new URL(value, location.origin);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
      return '';
    }
  }

  function renderProjectsAndAttention(summary, isAdmin) {
    const drafts = projects.filter(project => project.status === 'DRAFT').length;
    metric('dashProjects', projects.length);
    metric('dashPublished', projects.filter(project => project.status === 'PUBLISHED').length);
    metric('dashDrafts', drafts);
    metric('dashContent', contentItems.length);
    const ops = isAdmin || currentCmsRole === 'MODERATOR';
    const canEdit = ['ADMIN','EDITOR','WRITER'].includes(currentCmsRole);
    const latest = [...projects].sort((a,b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)).slice(0,3);
    get('dashboardProjects').innerHTML = latest.map(project => {
      const cover = projectCover(project.coverImage);
      const edit = canEdit && (currentCmsRole !== 'WRITER' || project.status === 'DRAFT');
      return '<div class="dashboard-row dashboard-project-row">' +
        '<div class="dashboard-thumb">' + (cover ? '<img alt="" loading="lazy" src="' + esc(cover) + '">' : icon('projects')) + '</div>' +
        '<div><strong>' + esc(project.title) + '</strong><small>' + esc(project.status) + '</small></div>' +
        (edit ? '<button type="button" class="admin-btn" data-dashboard-project="' + esc(project.id) + '">Edit</button>' : '') + '</div>';
    }).join('') || note('No projects yet.');
    root.querySelector('[data-dashboard-action="projects"]').hidden = currentCmsRole === 'MODERATOR';
    const rows = [];
    if (summary?.newInquiries) rows.push(item(format.format(summary.newInquiries) + (summary.newInquiries === 1 ? ' new inquiry' : ' new inquiries'), 'Unread in Leads', 'leads', 'View inquiries'));
    if (drafts && currentCmsRole !== 'MODERATOR') rows.push(item(format.format(drafts) + (drafts === 1 ? ' draft project' : ' draft projects'), 'Open the draft list to review', 'drafts', 'Review drafts'));
    if (isAdmin && summary?.admin?.whatsapp === false) rows.push(item('WhatsApp contact is inactive', 'Enable the contact button and add a valid number', 'whatsapp', 'Configure'));
    const fallback = ops && !summary ? 'Inquiry and settings checks unavailable.' : 'No items need attention.';
    get('dashboardAttention').innerHTML = rows.join('') || note(fallback);
  }

  function renderOperations(summary) {
    const state = summary?.admin;
    metric('dashInquiries', summary?.inquiries);
    get('dashboardHealth').classList.toggle('online', !!summary?.database);
    get('dashboardHealth').textContent = summary?.database ? '● Database online' : 'System status unavailable';
    get('dashboardLeads').innerHTML = summary ? (
      summary.leads.map(lead => item(lead.status === 'NEW' ? 'New inquiry' : 'Inquiry · ' + lead.status, time(lead.createdAt), null, null, 'leads')).join('') ||
      note('No inquiries yet.')
    ) : note('Inquiries unavailable.');
    const cards = summary ? [['Database',summary.database ? 'Online' : 'Unavailable','database',!!summary.database]] : [];
    if (state) {
      cards.push(['Storage',state.storage,'storage',null], ['Email',state.email ? 'Configured' : 'Not configured','leads',state.email]);
      const backupLabel = state.backup?.completedAt ? shortDate.format(new Date(state.backup.completedAt)) : 'No export recorded';
      cards.push(['Backup export',backupLabel,'sync',state.backup?.completedAt ? null : false]);
    }
    get('dashboardStatus').innerHTML = cards.map(([label,value,name,ok]) =>
      '<div data-check="' + (ok == null ? 'info' : ok ? 'ok' : 'warning') + '">' + icon(name) + '<small>' + esc(label) + '</small><strong>' + esc(value) + '</strong></div>').join('') || note('System checks unavailable.');
    get('dashboardReadiness').innerHTML = state ? [
      item('Homepage', state.homepage, 'homepage-studio', 'Open studio', 'homepage'),
      item('Skills', state.skills ? format.format(state.skills) + ' CMS entries' : 'Default skills', 'skills', 'Manage'),
      item('Navigation', state.navigation ? format.format(state.navigation) + ' managed entries in use' : 'Default navigation in use', 'production-navigation', 'Manage')
    ].join('') : note('Publish readiness unavailable.');
  }

  function renderTraffic(data) {
    const target = get('dashboardPerformance');
    metric('dashVisitors', data?.enabled ? data.overview?.visitors : null);
    if (!data?.enabled || !data.range) {
      target.innerHTML = note(data ? 'Analytics collection is disabled.' : 'Analytics unavailable.');
      return;
    }
    const byDay = new Map(data.timeseries.map(day => [day.date, day.pageViews]));
    const firstDay = Date.parse(data.range.from.slice(0,10));
    const days = Array.from({length:30}, (_, index) => {
      const date = new Date(firstDay + index * 86400000).toISOString().slice(0,10);
      return {date, views:byDay.get(date) || 0};
    });
    const max = Math.max(1, ...days.map(day => day.views));
    const total = format.format(data.overview.pageViews);
    target.innerHTML = '<p class="dashboard-traffic-label">' + total + ' page views · ' +
      days[0].date + ' to ' + days.at(-1).date + (data.partial ? ' · Partial report' : '') + '</p>' +
      '<div class="dashboard-chart" aria-hidden="true">' + days.map(({date,views}) =>
        '<span title="' + date + ': ' + format.format(views) + '" style="--bar:' + Math.round(views * 100 / max) + '%"></span>'
      ).join('') + '</div><details><summary>Daily counts (UTC)</summary><ul class="dashboard-days">' +
      days.map(({date,views}) => '<li>' + date + '<strong>' + format.format(views) + '</strong></li>').join('') + '</ul></details>';
  }

  window.refreshCmsDashboard = async function (refreshCollections = false) {
    const run = ++revision;
    const role = currentCmsRole;
    const admin = role === 'ADMIN';
    const ops = admin || role === 'MODERATOR';
    root.querySelectorAll('[data-dashboard-admin]').forEach(node => { node.hidden = !admin; });
    root.querySelectorAll('[data-dashboard-ops]').forEach(node => { node.hidden = !ops; });
    const button = get('dashboardRefresh');
    button.disabled = true;
    get('dashboardSyncLabel').textContent = 'Refreshing…';
    get('dashboardHealth').classList.remove('online');
    get('dashboardHealth').textContent = ops ? 'Checking system…' : 'Role-scoped workspace';
    const today = new Date();
    const start = new Date(today.getTime() - 29 * 86400000);
    const analyticsRange = '?from=' + start.toISOString().slice(0,10) + '&to=' + today.toISOString().slice(0,10);
    const results = await Promise.allSettled([
      refreshCollections ? refreshAdminCollection('projects') : null,
      refreshCollections ? refreshAdminCollection('content') : null,
      ops ? api('/admin/maintenance/dashboard') : null,
      ops ? api('/admin/maintenance/activity') : null,
      admin ? api('/admin/analytics/report' + analyticsRange) : null
    ]);
    if (run !== revision || role !== currentCmsRole) return;
    const [, , summary, activity, traffic] = results.map(result => result.status === 'fulfilled' ? result.value : null);
    renderProjectsAndAttention(summary, admin);
    if (ops) renderOperations(summary);
    if (admin) renderTraffic(traffic);
    get('dashboardActivity').innerHTML = activity ? (
      activity.activity.slice(0,6).map(entry => item(entry.label || entry.action, time(entry.createdAt))).join('') || note('No activity recorded.')
    ) : note('Activity unavailable.');
    button.disabled = false;
    const partial = results.some(result => result.status === 'rejected');
    get('dashboardSyncLabel').textContent = partial ? 'Retry incomplete refresh' :
      'Updated ' + new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(new Date());
  };

  get('dashboardRefresh').addEventListener('click', () => window.refreshCmsDashboard(true));
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.dashboardProject) {
      editProject(button.dataset.dashboardProject);
      return;
    }
    const action = button.dataset.dashboardAction;
    if (action === 'homepage-studio') {
      location.href = '/homepage-studio.html';
    } else if (action === 'skills' || action === 'whatsapp') {
      openAdminTab('maintenance');
      switchMaintenancePanel(action === 'skills' ? 'skills' : 'site');
      if (action === 'whatsapp') get('settingWhatsappEnabled')?.focus();
    } else if (action === 'projects' || action === 'drafts') {
      openAdminTab('projects');
      const search = get('projectSearch');
      search.value = '';
      get('projectStatusFilter').value = action === 'drafts' ? 'DRAFT' : '';
      renderProjects();
      get('projectStatusFilter').focus();
    } else if (['analytics','leads','production-navigation'].includes(action)) {
      openAdminTab(action);
    }
  });
})();
