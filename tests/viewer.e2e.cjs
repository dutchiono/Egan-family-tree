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
  const forest=page.locator('[data-visual-root=whole-family]'),view=forest.locator('.pedigree-viewport'),choose=page.getByRole('combobox',{name:'Choose a family branch'}),ready=()=>page.waitForFunction(()=>document.querySelector('[data-visual-root=whole-family]')?.dataset.ready==='true');
  await forest.waitFor();await ready();assert.equal(await choose.inputValue(),'john_egan_coilbwee_elder');
  const v=await view.boundingBox();assert(v.y<120&&v.height>650);assert.equal(await page.locator('.pedigree-viewport').count(),1);
  const defaultChildren=D.relationships.filter(r=>r.from==='john_egan_coilbwee_elder'&&r.type==='parent').map(r=>r.to);assert.equal(defaultChildren.length,10);
  for(const id of [...defaultChildren,'john_egan_coilbwee_elder','ellen_dee_egan','william_egan_coilbwee','john_dee_coilbwee']){
    let n=await forest.locator('.pedigree-node[data-person-id='+id+']').boundingBox();assert(n.x>=v.x-1&&n.x+n.width<=v.x+v.width+1&&n.y>=v.y-1&&n.y+n.height<=v.y+v.height+1,'default historical family not fully visible: '+id);
  }
  assert.equal(await forest.locator('.pedigree-node[data-person-id=john_egan]').count(),0,'do not merge the two Johns');
  const exhaustive=await page.evaluate(()=>{let collisions=[],count=0,refs=0,invalid=[];const key=r=>[r.from,r.to,r.type,r.confidence].join('|');
   for(const [id,dir] of [[null,null],...D.people.flatMap(p=>[[p.id,'anc'],[p.id,'desc']])]){
    let m=globalModel(id,dir),nodeIds=new Set(m.nodes.map(n=>n.id));count++;if(nodeIds.size!==m.nodes.length)invalid.push({id,dir,duplicate:true});
    let actual=m.paths.flatMap(p=>p.meta.edges?.map(e=>({...e,type:'parent'}))||(['partner','possible_same_person'].includes(p.meta.type)?[p.meta]:[]));let expected=D.relationships.filter(e=>nodeIds.has(e.from)&&nodeIds.has(e.to));if(actual.map(key).sort().join('\n')!==expected.map(key).sort().join('\n'))invalid.push({id,dir,actual:actual.length,expected:expected.length});refs+=actual.length;
    for(const p of m.paths)for(let j=1;j<p.points.length;j++){let [x1,y1]=p.points[j-1],[x2,y2]=p.points[j];for(const c of m.nodes){if(x1===x2&&x1>c.x+.1&&x1<c.x+m.nw-.1&&Math.min(y1,y2)<c.y+m.nh-.1&&Math.max(y1,y2)>c.y+.1)collisions.push({id,dir,meta:p.meta,c:c.id});if(y1===y2&&y1>c.y+.1&&y1<c.y+m.nh-.1&&Math.min(x1,x2)<c.x+m.nw-.1&&Math.max(x1,x2)>c.x+.1)collisions.push({id,dir,meta:p.meta,c:c.id})}}
   }
   return {count,refs,collisions:collisions.slice(0,3),collisionCount:collisions.length,invalid:invalid.slice(0,3),invalidCount:invalid.length}});
  assert.equal(exhaustive.count,D.people.length*2+1);assert.equal(exhaustive.collisionCount,0,JSON.stringify(exhaustive.collisions));assert.equal(exhaustive.invalidCount,0,JSON.stringify(exhaustive.invalid));
  await page.locator('.visual-controls').getByRole('button',{name:'Whole tree',exact:true}).click();await ready();assert.equal(await choose.inputValue(),'');const ids=await forest.locator('.pedigree-node').evaluateAll(nodes=>nodes.map(n=>n.dataset.personId));assert.deepEqual(sort(ids),sort(D.people.map(p=>p.id)));
  const model=await page.evaluate(()=>{let m=globalModel();return {nodes:m.nodes,paths:m.paths,nw:m.nw,nh:m.nh,levels:m.levels,width:m.width,height:m.height}});assert(model.width<1200&&model.height>2500);assert.equal(model.levels,7);
  const edges=model.paths.flatMap(p=>p.meta.edges?.map(e=>({...e,type:'parent'}))||(['partner','possible_same_person'].includes(p.meta.type)?[p.meta]:[]));assert.deepEqual(sort(edges.map(key)),sort(D.relationships.map(key)));
  const pos=new Map(model.nodes.map(n=>[n.id,n]));for(const e of D.relationships){let a=pos.get(e.from),b=pos.get(e.to);if(e.type==='parent')assert(a.level<b.level);if(e.type==='partner'){assert.equal(a.level,b.level);assert.equal(Math.abs(a.y-b.y),56)}}
  const shared=model.paths.filter(p=>p.meta.type==='parent'&&p.meta.edges.some(e=>e.from==='edward_jacob')&&p.meta.edges.some(e=>e.from==='mary_pat_egan'));assert.equal(shared.length,5);for(const [a,b,label] of [['denis_egan_coilbwee','margaret_daly_egan','Married 1917'],['edward_jacob','mary_pat_egan','Married 1958'],['phil','jeanmarie','Partners'],['william_jacob','margaret_jacob','Married 1977']]){let link=model.paths.find(p=>p.meta.type==='partner'&&[p.meta.from,p.meta.to].includes(a)&&[p.meta.from,p.meta.to].includes(b));assert(link&&link.points.length===4);assert.equal(link.points[0][0],link.points[3][0]);assert(link.points[1][0]>link.points[0][0]);}
  if(width===390){
   const session=await ctx.newCDPSession(page),box=await view.boundingBox(),x=box.x+box.width*.5,y=box.y+box.height*.5,before=await view.evaluate(x=>x.scrollTop);
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-85,id:1}]});await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert((await view.evaluate(x=>x.scrollTop))>before);
   const oldZoom=await view.getAttribute('data-zoom');await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-20,y,id:1},{x:x+20,y,id:2}]});await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-60,y,id:1},{x:x+60,y,id:2}]});await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.notEqual(await view.getAttribute('data-zoom'),oldZoom);
  }
  await page.getByRole('button',{name:'Fit all',exact:true}).click();assert.equal(await view.getAttribute('data-zoom'),'overview');assert.equal(await forest.locator('.semantic-jump').count(),9,'all overview branches remain available after ancestor additions');
  await forest.getByRole('button',{name:'Jake & Peggy',exact:true}).click();await ready();assert.equal(await choose.inputValue(),'william_jacob');assert(await forest.locator('.pedigree-node[data-person-id=margaret_jacob]').count());assert(await forest.locator('.pedigree-node[data-person-id=jennifer_jacob]').count());assert.equal(await forest.locator('.pedigree-node[data-person-id=mary_pat_egan]').count(),0);
  const search=page.getByRole('textbox',{name:'Find a person'}),ins=page.locator('#inspector');
  async function select(id){await search.fill(P.get(id).name);await page.locator('#results button').filter({has:page.getByText(P.get(id).name,{exact:true})}).first().click();await ready();assert.equal(await choose.inputValue(),id);const n=forest.locator('.pedigree-node[data-person-id='+id+']');assert((await n.getAttribute('class')).includes('root'));const b=await n.boundingBox(),v=await view.boundingBox();assert(b.x>=v.x-1&&b.x+b.width<=v.x+v.width+1&&b.y>=v.y-1&&b.y+b.height<=v.y+v.height+1)}
  await search.fill('Oconnor');assert(await page.locator('#results button').count());await search.press('Escape');await search.fill('');
  await select('denis_egan_coilbwee');assert(await forest.getByText('Married 1917',{exact:true}).count());assert(await forest.locator('.pedigree-node[data-person-id=margaret_daly_egan]').count());assert(await forest.locator('.pedigree-node[data-person-id=mary_pat_egan]').count());await page.getByRole('button',{name:'Details',exact:true}).click();assert(await ins.getByRole('heading',{name:'Partners',exact:true}).isVisible());assert(await ins.getByRole('button',{name:/Margaret Daly Egan/}).count());await ins.getByRole('button',{name:'Close details'}).click();
  if(P.has('george_g_bittner_sr')){
    assert.deepEqual(D.relationships.filter(r=>r.type==='parent'&&r.to==='jeanmarie').map(r=>r.from).sort(),['george_g_bittner_sr','jean_m_freund_bittner']);
    await select('george_g_bittner_sr');
    for(const id of ['george_g_bittner_sr','jean_m_freund_bittner','george_g_bittner_jr','mary_elizabeth_bittner_infant','jeanmarie'])assert.equal(await forest.locator('.pedigree-node[data-person-id='+id+']').count(),1);
    assert.equal(await forest.locator('.pedigree-node[data-person-id=mary_jacob_infant]').count(),0);
    await select('jeanmarie');await page.getByRole('button',{name:'Ancestors',exact:true}).click();await ready();
    for(const id of ['george_g_bittner_sr','jean_m_freund_bittner','jeanmarie'])assert.equal(await forest.locator('.pedigree-node[data-person-id='+id+']').count(),1);
    await select('jean_m_freund_bittner');await page.getByRole('button',{name:'Details',exact:true}).click();assert.equal(await ins.getByRole('link',{name:'2008 Jean M. Freund Bittner obituary · Pittsburgh Tribune-Review'}).count(),1);await ins.getByRole('button',{name:'Close details'}).click();
  }
  if(P.has('george_m_jacob')){
    assert.deepEqual(D.relationships.filter(r=>r.type==='parent'&&r.to==='theodore_kramer_jacob').map(r=>r.from).sort(),['george_m_jacob','josephine_t_kremer_jacob']);
    await select('theodore_kramer_jacob');await page.getByRole('button',{name:'Ancestors',exact:true}).click();await ready();
    for(const id of ['george_m_jacob','josephine_t_kremer_jacob','theodore_kramer_jacob'])assert.equal(await forest.locator('.pedigree-node[data-person-id='+id+']').count(),1);
    await select('george_m_jacob');await page.getByRole('button',{name:'Details',exact:true}).click();assert.equal(await ins.getByRole('link',{name:/Original 1930 U.S. census.*ED 2-203/}).count(),1);await ins.getByRole('button',{name:'Close details'}).click();
  }
  if(P.has('john_jacob_elder')){
    assert.deepEqual(D.relationships.filter(r=>r.type==='parent'&&r.to==='george_m_jacob').map(r=>[r.from,r.confidence]).sort(),[['barbara_jacob_elder','secondary'],['john_jacob_elder','secondary']]);
    await select('george_m_jacob');await page.getByRole('button',{name:'Ancestors',exact:true}).click();await ready();
    for(const id of ['john_jacob_elder','barbara_jacob_elder','george_m_jacob'])assert.equal(await forest.locator('.pedigree-node[data-person-id='+id+']').count(),1);
    await select('george_m_jacob');await page.getByRole('button',{name:'Details',exact:true}).click();assert.equal(await ins.getByRole('link',{name:/Original 1880 U.S. census.*ED 146/}).count(),1);assert.equal(await ins.getByRole('link',{name:/Original 1900 U.S. census.*ED 245/}).count(),1);await ins.getByRole('button',{name:'Close details'}).click();
  }
  if(P.has('edward_j_cochran')){
    assert.deepEqual(D.relationships.filter(r=>r.type==='parent'&&r.to==='veronica_cochran_freund').map(r=>[r.from,r.confidence]).sort(),[['edward_j_cochran','secondary'],['margaret_a_kelly_cochran','secondary']]);
    await select('veronica_cochran_freund');await page.getByRole('button',{name:'Ancestors',exact:true}).click();await ready();
    for(const id of ['edward_cochran_elder','edward_j_cochran','margaret_a_kelly_cochran','veronica_cochran_freund'])assert.equal(await forest.locator('.pedigree-node[data-person-id='+id+']').count(),1);
    await select('veronica_cochran_freund');await page.getByRole('button',{name:'Details',exact:true}).click();assert.equal(await ins.getByRole('link',{name:/Original 1900 U.S. census.*ED 266/}).count(),1);await ins.getByRole('button',{name:'Close details'}).click();
  }
  if(P.has('john_j_weisser')){
    assert.deepEqual(D.relationships.filter(r=>r.type==='parent'&&r.to==='alma_c_weisser_bittner').map(r=>[r.from,r.confidence]).sort(),[['clara_i_weisser','secondary'],['john_j_weisser','secondary']]);
    await select('alma_c_weisser_bittner');await page.getByRole('button',{name:'Ancestors',exact:true}).click();await ready();
    for(const id of ['john_j_weisser','clara_i_weisser','alma_c_weisser_bittner'])assert.equal(await forest.locator('.pedigree-node[data-person-id='+id+']').count(),1);
    await select('alma_c_weisser_bittner');await page.getByRole('button',{name:'Details',exact:true}).click();assert.equal(await ins.getByRole('link',{name:/Original 1900 U.S. census.*ED 253/}).count(),1);await ins.getByRole('button',{name:'Close details'}).click();
  }
  if(P.has('gabriel_weisser')){
    assert.deepEqual(D.relationships.filter(r=>r.type==='parent'&&r.to==='john_j_weisser').map(r=>[r.from,r.confidence]).sort(),[['caroline_weisser','secondary'],['gabriel_weisser','secondary']]);
    await select('john_j_weisser');await page.getByRole('button',{name:'Ancestors',exact:true}).click();await ready();
    for(const id of ['gabriel_weisser','caroline_weisser','john_j_weisser'])assert.equal(await forest.locator('.pedigree-node[data-person-id='+id+']').count(),1);
    await select('john_j_weisser');await page.getByRole('button',{name:'Details',exact:true}).click();assert.equal(await ins.getByRole('link',{name:/Original 1880 U.S. census.*ED 118/}).count(),1);assert.equal(await ins.getByRole('link',{name:/1910 Pennsylvania census Miracode.*ED 449/}).count(),1);await ins.getByRole('button',{name:'Close details'}).click();
  }
  if(P.has('adam_bittner')){
    assert.deepEqual(D.relationships.filter(r=>r.type==='parent'&&r.to==='frank_j_bittner').map(r=>[r.from,r.confidence]).sort(),[['adam_bittner','secondary'],['regina_huber_bittner','secondary']]);
    await select('frank_j_bittner');await page.getByRole('button',{name:'Ancestors',exact:true}).click();await ready();
    for(const id of ['adam_bittner','regina_huber_bittner','frank_j_bittner'])assert.equal(await forest.locator('.pedigree-node[data-person-id='+id+']').count(),1);
    await select('frank_j_bittner');await page.getByRole('button',{name:'Details',exact:true}).click();assert.equal(await ins.getByRole('link',{name:/Pittsburgh Post-Gazette.*29 January 1951/}).count(),1);assert.equal(await ins.getByRole('link',{name:/Pittsburgh Post-Gazette.*21 February 1966/}).count(),1);await ins.getByRole('button',{name:'Close details'}).click();
  }
  await select('jennifer_jacob');assert(await forest.locator('.pedigree-node[data-person-id=margaret_jacob]').count());assert(await forest.locator('.pedigree-node[data-person-id=william_jacob]').count());assert.equal(await forest.locator('.pedigree-node[data-person-id=mary_pat_egan]').count(),0);
  await select('mary_pat_egan');assert(await forest.getByText('Married 1958',{exact:true}).count());assert(await forest.getByText('Mary · infant daughter',{exact:true}).isVisible());assert(await forest.locator('.pedigree-node[data-person-id=mary_jacob_infant]').getByText('Died at birth · date unknown',{exact:true}).isVisible());assert.equal(await forest.locator('.pedigree-node[data-person-id=mary_pat_egan]').count(),1);assert.equal(await forest.locator('.pedigree-node[data-person-id=mary_jacob_infant]').count(),1);assert(await forest.locator('.pedigree-node[data-person-id=edward_jacob]').count());assert.equal(await forest.locator('.pedigree-node[data-person-id=jennifer_jacob]').count(),0);
  for(const r of D.relationships.filter(r=>r.from==='mary_pat_egan'&&r.type==='parent'))assert(await forest.locator('.pedigree-node[data-person-id='+r.to+']').count());
  await page.getByRole('button',{name:'Details',exact:true}).click();assert(await ins.getByRole('heading',{name:'Mary Patricia Egan Jacob',exact:true}).isVisible());await ins.getByRole('button',{name:'Close details'}).click();
  await select('john_egan_ireland_1874');assert.equal(await forest.locator('.pedigree-node[data-person-id=john_egan]').count(),0);await page.getByRole('button',{name:'Ancestors',exact:true}).click();await ready();
  await select('margaret_daly_egan');await page.getByRole('button',{name:'Details',exact:true}).click();assert.equal(await ins.getByRole('link',{name:'1897 Margaret Daly civil birth · GRO 10728845'}).getAttribute('href'),'https://www.irishgenealogy.ie/view/?record_id=cibi-10728845');await ins.getByRole('button',{name:'Close details'}).click();
  await select('john_egan');await page.getByRole('button',{name:'Details',exact:true}).click();await ins.getByRole('button',{name:'Open 3620.jpg ↗'}).click();await page.waitForFunction(()=>document.querySelector('#photo-image').naturalWidth>0);await page.getByRole('button',{name:'Close ✕'}).click();await ins.getByRole('button',{name:'Close details'}).click();
  if(width===390)await page.getByRole('button',{name:'Family tree menu'}).click();
  await page.locator('#rail-everyone').click();assert.deepEqual(sort(await page.locator('.directory .endpoint').evaluateAll(a=>a.map(x=>x.dataset.personId))),sort(D.people.map(p=>p.id)));
  if(width===390)await page.getByRole('button',{name:'Family tree menu'}).click();
  await page.locator('#rail-connections').click();let list=await page.locator('.relation-row').evaluateAll(a=>a.map(r=>({from:r.dataset.from,to:r.dataset.to,type:r.dataset.type,confidence:r.dataset.confidence})));assert.deepEqual(sort(list.map(key)),sort(D.relationships.map(key)));
  // Deep link is available directly even from a phone message.
  await page.goto(pathToFileURL(path.join(repo,'family_tree.html')).href+'?view=egan-connection');const connection=page.locator('[data-visual-root=egan-connection]');await connection.waitFor();await page.waitForFunction(()=>document.querySelector('[data-visual-root=egan-connection]')?.dataset.ready==='true');
  assert.equal(await connection.locator('.pedigree-node').count(),11);assert(await page.getByText('How Nan & Pap may be related',{exact:true}).isVisible());assert(await page.getByText(/first cousins once removed/).isVisible());assert(await connection.getByText('Possible same person — not proven',{exact:true}).isVisible());assert.equal(await connection.locator('path.identity-active').count(),1);
  const pathModel=await page.evaluate(()=>eganConnection());const personIds=new Set(pathModel.nodes.map(n=>n.id));assert.equal(personIds.size,11);assert(personIds.has('john_egan_ireland_1874')&&personIds.has('john_egan'));
  const pathEdges=pathModel.paths.flatMap(p=>p.meta.edges?.map(e=>({...e,type:'parent'}))||(['partner','possible_same_person'].includes(p.meta.type)?[p.meta]:[]));assert.deepEqual(sort(pathEdges.map(key)),sort(D.relationships.filter(e=>personIds.has(e.from)&&personIds.has(e.to)).map(key)));
  for(const edge of pathEdges)assert.notEqual(edge.from,edge.to);
  const pathCollisions=[];for(const p of pathModel.paths)for(let j=1;j<p.points.length;j++){const [x1,y1]=p.points[j-1],[x2,y2]=p.points[j];for(const c of pathModel.nodes){if(x1===x2&&x1>c.x+.1&&x1<c.x+pathModel.nw-.1&&Math.min(y1,y2)<c.y+pathModel.nh-.1&&Math.max(y1,y2)>c.y+.1)pathCollisions.push(c.id);if(y1===y2&&y1>c.y+.1&&y1<c.y+pathModel.nh-.1&&Math.min(x1,x2)<c.x+pathModel.nw-.1&&Math.max(x1,x2)>c.x+.1)pathCollisions.push(c.id)}}assert.deepEqual(pathCollisions,[]);
  let pb=await connection.locator('.pedigree-viewport').boundingBox();for(const id of personIds){let n=await connection.locator('.pedigree-node[data-person-id='+id+']').boundingBox();assert(n.x>=pb.x-1&&n.x+n.width<=pb.x+pb.width+1&&n.y>=pb.y-1&&n.y+n.height<=pb.y+pb.height+1)}
  await connection.getByRole('button',{name:'Fit all',exact:true}).click();assert.equal(await connection.locator('.pedigree-node').count(),11);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));assert.deepEqual(errors,[]);
  console.log(width+'×'+height+': all 10 Irish children visible at default; '+ids.length+' unique whole-tree nodes / '+edges.length+' exact edges; '+exhaustive.count+' branch models / '+exhaustive.refs+' canonical references / zero card intersections; Jake/Peg/Jennifer, Nan/Ed shared 5 children, search, pan/pinch/fit, records/photos PASS');
  await ctx.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
