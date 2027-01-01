import test from 'node:test';
import assert from 'node:assert/strict';
import {relevantPortfolio} from '../dist/src/lib/portfolio-relevance.js';
import {behanceCaseStudies} from './behance-case-studies.mjs';
import {guides} from './studio-guides.mjs';
test('assistant matches public titles in both languages beyond the first 18 works',()=>{
 const projects=behanceCaseStudies.map(p=>p.project);
 assert.equal(relevantPortfolio('পানি ফিল্টার',projects,1)[0].slug,'xle-4040-water-filtration-amazon');
 assert.equal(relevantPortfolio('Euphoria',projects,1)[0].slug,'euphoria-eye-palette');
 assert.ok(relevantPortfolio('Amazon listing',guides,3).length);
 assert.deepEqual(relevantPortfolio('show your work',projects,2),[]);
});
