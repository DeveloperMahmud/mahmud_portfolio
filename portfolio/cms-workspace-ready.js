window.whenCmsWorkspaceReady=callback=>{
  if(document.body?.classList.contains('cms-workspace-active'))return callback();
  document.addEventListener('admin:workspace-ready',callback,{once:true});
};
