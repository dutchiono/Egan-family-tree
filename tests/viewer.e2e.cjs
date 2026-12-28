const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const repo=path.resolve(__dirname,'..'),D=JSON.parse(fs.readFileSync(path.join(repo,'master_family.json'))),P=new Map(D.people.map(p=>[p.id,p]));
const sort=a=>[...a].sort(),key=r=>[r.from,r.to,r.type,r.confidence].join('|');
(async()=>{
 const launch={headless:true,args:['--no-sandbox','--disable-dev-shm-usage']};if(process.env.CHROMIUM_BIN)launch.executablePath=process.env.CHROMIUM_BIN;
 const browser=await chromium.launch(launch);
 try{
  for(const [width,height] of [[390,844],[1280,900]]){
   const ctx=await browser.newContext({viewport:{width,height},isMobile:width===390,hasTouch:width===390,deviceScaleFactor:1,offline:true});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',err=>errors.push(String(err)));
   await page.goto(pathToFileURL(path.join(repo,'family_tree.html')).href);
   assert.equal(await page.locator('#focus-content h1').innerText(),'Egan & connected families');
   const irish=page.locator('[data-visual-root=john_egan_coilbwee_elder]'),american=page.locator('[data-visual-root=john_egan]');await irish.waitFor();await irish.locator('[data-node-key]').first().waitFor();await irish.locator('.pedigree-viewport').waitFor();await page.waitForFunction(()=>document.querySelector('[data-visual-root=john_egan_coilbwee_elder]').dataset.ready==='true');if(width===390){const v=await irish.locator('.pedigree-viewport').boundingBox(),a=await irish.locator('.pedigree-node[data-person-id=john_egan_coilbwee_elder]').first().boundingBox(),b=await irish.locator('.pedigree-node[data-person-id=ellen_dee_egan]').first().boundingBox();assert(v.y<420&&a.x>=v.x&&b.x+b.width<=v.x+v.width&&a.y+a.height<height);}assert(await irish.locator('.pedigree-node[data-person-id=ellen_dee_egan]').count());assert(await american.locator('.pedigree-node[data-person-id=bridget_kane]').count());
   await page.locator('[data-visual-root=helen_egan] button').filter({hasText:'Explore branch'}).click();assert.equal(await page.locator('.visual-panel').count(),1);assert(await page.locator('[data-visual-root=helen_egan]').isVisible());await page.getByRole('button',{name:'Family tree',exact:true}).click();assert(await irish.isVisible());
   const validateVisual=async()=>{
    const result=await page.locator('.pedigree-stage').evaluateAll(stages=>stages.map(stage=>{
     let cards=[...stage.querySelectorAll('.pedigree-node')].map(n=>({id:n.dataset.personId,x:parseFloat(n.style.left),y:parseFloat(n.style.top),w:156,h:80})),paths=[...stage.querySelectorAll('svg path')];
     let crossings=[];for(const p of paths){let meta=JSON.parse(p.dataset.meta),pts=[...p.getAttribute('d').matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)].map(a=>[+a[1],+a[2]]);
      for(let j=1;j<pts.length;j++){let [x1,y1]=pts[j-1],[x2,y2]=pts[j];for(const c of cards){if(x1===x2&&x1>c.x+.1&&x1<c.x+c.w-.1&&Math.min(y1,y2)<c.y+c.h-.1&&Math.max(y1,y2)>c.y+.1)crossings.push({meta,id:c.id});if(y1===y2&&y1>c.y+.1&&y1<c.y+c.h-.1&&Math.min(x1,x2)<c.x+c.w-.1&&Math.max(x1,x2)>c.x+.1)crossings.push({meta,id:c.id});}}
     }
     return {crossings,links:paths.map(p=>JSON.parse(p.dataset.meta))}
    }));
    assert(result.every(x=>!x.crossings.length),JSON.stringify(result.flatMap(x=>x.crossings).slice(0,3)));
    let canonical=new Set(D.relationships.map(key));for(const l of result.flatMap(r=>r.links)){if(l.type==='partner')assert(canonical.has(key(l)));for(const edge of l.edges||[])assert(canonical.has(key({...edge,type:'parent'})))}
   };
   const exhaustive=await page.evaluate(()=>{
    let count=0,connections=0,collisions=0;
    const original=new Set(D.relationships.map(r=>[r.from,r.to,r.type,r.confidence].join('|')));
    for(const p of D.people)for(const dir of ['anc','desc']){
     let model=visualModel(p.id,3,dir);count++;
     for(const path of model.paths){
      let m=path.meta;if(m.type==='partner'&&!original.has([m.from,m.to,m.type,m.confidence].join('|')))throw Error('invented spouse');
      for(const edge of m.edges||[]){connections++;if(!original.has([edge.from,edge.to,'parent',edge.confidence].join('|')))throw Error('invented parent')}
      for(let j=1;j<path.points.length;j++){let [x1,y1]=path.points[j-1],[x2,y2]=path.points[j];for(const c of model.nodes){if(x1===x2&&x1>c.x+.1&&x1<c.x+NW-.1&&Math.min(y1,y2)<c.y+NH-.1&&Math.max(y1,y2)>c.y+.1)collisions++;if(y1===y2&&y1>c.y+.1&&y1<c.y+NH-.1&&Math.min(x1,x2)<c.x+NW-.1&&Math.max(x1,x2)>c.x+.1)collisions++;}}
     }
    }
    return {count,connections,collisions}
   });
   assert.equal(exhaustive.count,D.people.length*2);assert.equal(exhaustive.collisions,0);console.log(width+' visual: '+exhaustive.count+' root/direction models, '+exhaustive.connections+' source-backed parent references, zero card crossings');
   await validateVisual();let choose=page.getByRole('combobox',{name:'Choose a family branch'});
   await choose.selectOption('william_jacob');await validateVisual();assert(await page.locator('.pedigree-node[data-person-id=margaret_jacob]').count());assert(await page.locator('.pedigree-node[data-person-id=jennifer_jacob]').count());assert(!(await page.locator('.pedigree-node[data-person-id=mary_pat_egan]').count()));
   await choose.selectOption('edward_jacob');await validateVisual();assert(await page.locator('.pedigree-node[data-person-id=mary_pat_egan]').count());assert(!(await page.locator('.pedigree-node[data-person-id=jennifer_jacob]').count()));
   await page.getByRole('button',{name:'Ancestors',exact:true}).click();await validateVisual();
   await page.getByRole('button',{name:'Family tree',exact:true}).click();await irish.locator('button[aria-label="Zoom tree in"]').click();await irish.locator('button', {hasText:'Fit'}).click();await irish.locator('button',{hasText:'Root'}).click();await validateVisual();
   await page.getByRole('button',{name:'Family tree',exact:true}).click();
   const search=page.getByRole('textbox',{name:'Find a person'}),ins=page.locator('#inspector');
   await search.fill('Oconnor');assert((await page.locator('#results button').count())>0);assert((await page.locator('#results button').allTextContents()).some(s=>/O’Connor/i.test(s)));await search.press('Escape');await search.fill('');
   const select=async id=>{await search.fill(P.get(id).name);await page.locator('#results button').filter({has:page.getByText(P.get(id).name,{exact:true})}).first().click();assert.equal(await page.locator('#focus-content h1').innerText(),P.get(id).name)};
   const allRows=()=>page.locator('.relation-row').evaluateAll(rows=>rows.map(r=>({from:r.dataset.from,to:r.dataset.to,type:r.dataset.type,confidence:r.dataset.confidence})));
   await select('jennifer_jacob');
   let rows=await allRows();assert.deepEqual(sort(rows.map(key)),sort(D.relationships.filter(r=>r.from==='jennifer_jacob'||r.to==='jennifer_jacob').map(key)));
   assert(rows.some(r=>r.from==='william_jacob'&&r.to==='jennifer_jacob'&&r.type==='parent'));assert(rows.some(r=>r.from==='margaret_jacob'&&r.to==='jennifer_jacob'&&r.type==='parent'));assert(!rows.some(r=>r.from==='mary_pat_egan'||r.to==='mary_pat_egan'));
   await select('margaret_jacob');rows=await allRows();assert(rows.some(r=>r.from==='william_jacob'&&r.to==='margaret_jacob'&&r.type==='partner'));
   await select('mary_pat_egan');rows=await allRows();assert(rows.some(r=>r.from==='edward_jacob'&&r.to==='mary_pat_egan'&&r.type==='partner'));assert(!rows.some(r=>r.from==='jennifer_jacob'||r.to==='jennifer_jacob'));
   assert(!D.people.some(p=>/ostrica/i.test([p.name,...(p.aliases||[])].join(' '))));
   await page.getByRole('button',{name:'Trace ancestors',exact:true}).click();
   const ancestors=new Set((await allRows()).flatMap(r=>[r.from,r.to]));assert.deepEqual(sort([...ancestors]),sort(['mary_pat_egan','margaret_daly_egan','denis_egan_coilbwee','john_egan_coilbwee_elder','ellen_dee_egan','william_egan_coilbwee','john_dee_coilbwee','michael_daly_coolnaleen','mary_murphy_daly','patrick_daly_coolnaleen','john_murphy_coolnaleen']));
   await select('john_egan_coilbwee_elder');rows=await allRows();assert.equal(rows.filter(r=>r.from==='john_egan_coilbwee_elder'&&r.type==='parent'&&r.confidence==='documented').length,10);
   await select('hanora_egan_ireland_1889');await page.getByRole('button',{name:'Person details & sources'}).click();assert.equal(await ins.getByRole('link',{name:'1889 Hanora Egan civil birth · GRO 11795674'}).getAttribute('href'),'https://www.irishgenealogy.ie/view/?record_id=cibi-11795674');await ins.getByRole('button',{name:'Close details'}).click();
   await select('john_egan_ireland_1874');assert.equal((await allRows()).filter(r=>r.type==='possible_same_person').length,1);
   await page.getByRole('button',{name:'Trace ancestors',exact:true}).click();assert.equal((await allRows()).filter(r=>r.type==='possible_same_person').length,0);
   await select('margaret_daly_egan');await page.getByRole('button',{name:'Person details & sources'}).click();assert(await ins.getByRole('heading',{name:'Margaret Daly Egan',exact:true}).isVisible());assert.equal(await ins.getByRole('link',{name:'1897 Margaret Daly civil birth · GRO 10728845'}).getAttribute('href'),'https://www.irishgenealogy.ie/view/?record_id=cibi-10728845');await ins.getByRole('button',{name:'Close details'}).click();
   await select('john_egan');await page.getByRole('button',{name:'Person details & sources'}).click();await ins.getByRole('button',{name:'Open 3620.jpg ↗'}).click();await page.waitForFunction(()=>document.querySelector('#photo-image').naturalWidth>0);await page.getByRole('button',{name:'Close ✕'}).click();await ins.getByRole('button',{name:'Close details'}).click();
   await page.getByRole('button',{name:'Everyone',exact:true}).click();const ids=await page.locator('.directory .endpoint').evaluateAll(a=>a.map(x=>x.dataset.personId));assert.deepEqual(sort(ids),sort(D.people.map(p=>p.id)));
   await page.getByRole('button',{name:'All connections'}).click();rows=await allRows();assert.deepEqual(sort(rows.map(key)),sort(D.relationships.map(key)));
   const geometry=await page.locator('.relation-row').evaluateAll(rows=>rows.map(r=>{let [a,link,b]=r.children,rect=x=>x.getBoundingClientRect(),ar=rect(a),br=rect(b),sr=rect(link.querySelector('svg')),rr=rect(r);return {ids:[a.dataset.personId,b.dataset.personId],expected:[r.dataset.from,r.dataset.to],valid:ar.right<=sr.left+1&&sr.right<=br.left+1&&sr.top>=rr.top&&sr.bottom<=rr.bottom&&ar.left>=rr.left&&br.right<=rr.right&&ar.width>=55&&br.width>=55}}));
   assert(geometry.every(g=>g.valid&&g.ids.join('|')===g.expected.join('|')),'Every connector must lie entirely between its named endpoints and within its own row');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
   if(width===390){await page.getByRole('button',{name:'Branches',exact:true}).click();await page.getByRole('button',{name:'Daly / Murphy ancestors Margaret Daly Egan'}).click();assert.equal(await page.locator('#focus-content h1').innerText(),'Margaret Daly Egan');}
   assert.deepEqual(errors,[]);
   console.log(width+'x'+height+': '+ids.length+' unique directory entries, '+rows.length+' exact isolated relationship routes, endpoint geometry, Jennifer/Peg/William, Mary/Edward, ancestry, identity exclusion, sources/photo and mobile nav PASS');
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
