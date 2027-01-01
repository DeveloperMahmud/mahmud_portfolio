// Optional offline generation. The committed renditions also work on plain static hosts.
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {writeFile} from 'node:fs/promises';
import {behanceCaseStudies} from './behance-case-studies.mjs';
for(const {project} of behanceCaseStudies){
  const path='portfolio'+project.coverImage;
  const source=await loadImage(path);
  const width=Math.min(640,source.width);
  const height=Math.round(source.height*width/source.width);
  const canvas=createCanvas(width,height);
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,0,0,width,height);
  await writeFile(path.replace('cover.webp','card.webp'),await canvas.encode('webp',76));
}
