window.projectSliderCaption = function(project) {
  const deliverables = Array.isArray(project.deliverables) ? project.deliverables.join(', ') : '';
  const fields = [project.sliderDescription, project.homepageSubtitle, project.projectSubtitle, deliverables, project.description];
  for (const value of fields) {
    if (typeof value !== 'string') continue;
    const caption = value.trim().replace(/\s+/g, ' ');
    if (caption && caption !== project.title && caption !== project.category) return caption;
  }
  return '';
};
