(() => {
  'use strict';
  const root = document.querySelector('#dashboardTab');
  if (!root) return;
  const get = id => document.getElementById(id);
  const format = new Intl.NumberFormat();
  const shortDate = new Intl.DateTimeFormat(undefined, {dateStyle:'medium'});
  const dateTime = new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeStyle:'short'});
  const note = message => '<p class="notice">' + esc(message) + '</p>';
  const time = value => value ? dateTime.format(new Date(value)) : '—';
  const item = (title, description, action, label) =>
    '<div class="dashboard-row"><div><strong>' + esc(title) + '</strong><small>' + esc(description) +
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
    const latest = [...projects].sort((a,b) => Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt)).slice(0,4);
    get('dashboardProjects').innerHTML = latest.map(project => {
      const cover = projectCover(project.coverImage);
      const edit = canEdit && (currentCmsRole !== 'WRITER' || project.status === 'DRAFT');
      return '<div class="dashboard-row dashboard-project-row">' +
        '<div class="dashboard-thumb">' + (cover ? '<img alt="" loading="lazy" src="' + esc(cover) + '">' : '') + '</div>' +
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
    get('dashboardHealth').textContent = summary?.database ? '● Database online' : 'System status unavailable';
    get('dashboardLeads').innerHTML = summary ? (
      summary.leads.map(lead => item(lead.status === 'NEW' ? 'New inquiry' : 'Inquiry · ' + lead.status, time(lead.createdAt))).join('') ||
      note('No inquiries yet.')
    ) : note('Inquiries unavailable.');
    const cards = summary ? [['Database','Online']] : [];
    if (state) {
      cards.push(['Storage',state.storage], ['Email',state.email ? 'Configured' : 'Not configured']);
      const backupLabel = state.backup?.completedAt ? shortDate.format(new Date(state.backup.completedAt)) : 'No export recorded';
      cards.push(['Latest backup export',backupLabel]);
    }
    get('dashboardStatus').innerHTML = cards.map(([label,value]) =>
      '<div><small>' + esc(label) + '</small><strong>' + esc(value) + '</strong></div>').join('') || note('System checks unavailable.');
    get('dashboardReadiness').innerHTML = state ? [
      item('Homepage', state.homepage, 'homepage-studio', 'Open studio'),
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
