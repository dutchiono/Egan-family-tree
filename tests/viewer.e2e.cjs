/* Run with Node + Playwright, optional PLAYWRIGHT_MODULE / CHROMIUM_BIN. This is an offline local-file test. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const repo=path.resolve(__dirname,'..'), D=JSON.parse(fs.readFileSync(path.join(repo,'master_family.json')));
const sorted = a => [...a].sort();
(async()=>{
 const launch={headless:true,args:['--no-sandbox','--disable-dev-shm-usage']};
 if(process.env.CHROMIUM_BIN)launch.executablePath=process.env.CHROMIUM_BIN;
 if(process.env.CHROMIUM_SINGLE_PROCESS==='1')launch.args.push('--single-process','--no-zygote');
 if(process.env.CHROMIUM_HELPER){const helper=require(process.env.CHROMIUM_HELPER).default;launch.executablePath=await helper.executablePath();launch.args=helper.args.filter(a=>!/^--(?:disable-web-security|allow-running-insecure-content|disable-site-isolation-trials|disable-features=|enable-features=SharedArrayBuffer)/.test(a));}
 for(const [width,height] of [[390,844],[1280,900]]){
 const browser=await chromium.launch(launch);
 try {
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width===390,hasTouch:width===390,deviceScaleFactor:1,offline:true});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',err=>errors.push(String(err)));
  await page.goto(pathToFileURL(path.join(repo,'family_tree.html')).href);
  const ids=await page.locator('button.tile').evaluateAll(a=>a.map(x=>x.dataset.personId));
  assert.equal(ids.length,D.people.length);assert.deepEqual(sorted(ids),sorted(D.people.map(x=>x.id)));
  const edges=await page.locator('svg.edges path').evaluateAll(a=>a.map(x=>[x.dataset.from,x.dataset.to,x.dataset.type,x.dataset.confidence].join('|')));
  assert.deepEqual(sorted(edges),sorted(D.relationships.map(r=>[r.from,r.to,r.type,r.confidence].join('|'))));
  assert.equal(await page.locator('svg.edges path.possible-identity.tentative').count(),1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  if(process.env.QA_SCREENSHOTS)await page.screenshot({path:path.join(process.env.QA_SCREENSHOTS,`initial-${width}.png`)});
  const search=page.getByRole('textbox',{name:'Find a person'}),ins=page.locator('#inspector');
  await search.fill('Mary Patricia Egan Jacob');
  await page.locator('#results button').first().click();
  assert(await ins.getByRole('heading',{name:'Mary Patricia Egan Jacob',exact:true}).isVisible());
  assert(await ins.getByRole('button',{name:'Denis Egan Secondary source'}).isVisible());
  assert(await ins.getByRole('button',{name:'Margaret Daly Egan Secondary source'}).isVisible());
  await ins.getByRole('button',{name:'Trace ancestors'}).click();
  let hi=await page.locator('.tile:not(.dim)').evaluateAll(a=>a.map(x=>x.dataset.personId));
  assert.deepEqual(sorted(hi),sorted(['mary_pat_egan','margaret_daly_egan','denis_egan_coilbwee','john_egan_coilbwee_elder','ellen_dee_egan','william_egan_coilbwee','john_dee_coilbwee','michael_daly_coolnaleen','mary_murphy_daly','patrick_daly_coolnaleen','john_murphy_coolnaleen']));
  assert.equal(await page.locator('svg.edges path.possible-identity.dim').count(),1);
  await ins.getByRole('button',{name:'Margaret Daly Egan Secondary source'}).click();
  assert(await ins.getByRole('heading',{name:'Margaret Daly Egan',exact:true}).isVisible());
  assert(await ins.getByRole('button',{name:'Mary Murphy Daly Original civil record'}).isVisible());
  assert.equal(await ins.getByRole('link',{name:'1897 Margaret Daly civil birth · GRO 10728845'}).getAttribute('href'),'https://www.irishgenealogy.ie/view/?record_id=cibi-10728845');
  assert.equal(await ins.locator('a[href="https://www.irishgenealogy.ie/files/civil/birth_returns/births_1897/02100/1800407.pdf"]').count(),1);
  if(process.env.QA_SCREENSHOTS)await page.screenshot({path:path.join(process.env.QA_SCREENSHOTS,`margaret-${width}.png`)});
  await ins.getByRole('button',{name:'Close details'}).click();
  await search.fill('John Egan (Irish birth record)');await page.locator('#results button').first().click();
  assert(await ins.getByRole('heading',{name:'Possible identity match (not a family relationship)'}).isVisible());
  await ins.getByRole('button',{name:'Trace ancestors'}).click();
  hi=await page.locator('.tile:not(.dim)').evaluateAll(a=>a.map(x=>x.dataset.personId));
  assert.deepEqual(sorted(hi),sorted(['john_egan_ireland_1874','john_egan_coilbwee_elder','ellen_dee_egan','william_egan_coilbwee','john_dee_coilbwee']));
  await ins.getByRole('button',{name:'John Egan Unconfirmed'}).click();
  assert(await ins.getByRole('heading',{name:'John Egan',exact:true}).isVisible());
  await ins.getByRole('button',{name:'Open 3620.jpg ↗'}).click();
  assert(await page.locator('#photo-modal').isVisible());await page.waitForFunction(()=>document.querySelector('#photo-image').naturalWidth>0);
  await page.getByRole('button',{name:'Close ✕'}).click();
  assert(!(await page.locator('#photo-modal').isVisible()));
  await page.getByRole('button',{name:'Fit the entire tree'}).click();
  if(width===390){
    await page.getByRole('button',{name:'Branches'}).click();
    await page.getByRole('button',{name:'Daly / Murphy ancestors Margaret Daly Egan'}).click();
    assert(await ins.getByRole('heading',{name:'Margaret Daly Egan',exact:true}).isVisible());
  }
  assert.equal(new Set(await page.locator('button.tile').evaluateAll(a=>a.map(x=>x.dataset.personId))).size,D.people.length);
  assert.deepEqual(errors,[]);
  console.log(`${width}×${height}: ${ids.length} unique person tiles, ${edges.length} exact relationship paths, search, branch, ancestor trace, civil links, identity exclusion and photos PASS`);
  await ctx.close();
 } finally { await browser.close() }
 }
})().catch(err=>{console.error(err);process.exitCode=1});
