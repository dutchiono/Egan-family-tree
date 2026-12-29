"""Offline source/data regression checks. No network access or personal-record output."""
import csv,json
from pathlib import Path
repo=Path(__file__).resolve().parents[1];d=json.loads((repo/'master_family.json').read_text())
p={x['id']:x for x in d['people']};r=d['relationships']
assert len(p)==len(d['people'])
assert len({(x['from'],x['to'],x['type']) for x in r})==len(r)
assert all(x['from'] in p and x['to'] in p and x['from']!=x['to'] and x['confidence'] in {'documented','secondary','clear','tentative'} for x in r)
with (repo/'people.csv').open(encoding='utf-8-sig',newline='') as f:
 rows=list(csv.DictReader(f));assert len(rows)==len(p) and {x['id'] for x in rows}==set(p)
 for x in rows:
  for k,v in x.items():assert v==('; '.join(p[x['id']].get(k,[])) if k in ['aliases','notes','sources'] else p[x['id']].get(k,''))
with (repo/'relationships.csv').open(encoding='utf-8-sig',newline='') as f:assert list(csv.DictReader(f))==r
assert len(list((repo/'photos').glob('*.jpg')))==7
elder={'patrick_egan_ireland_1869','mary_egan_ireland_1870','william_egan_ireland_1872','john_egan_ireland_1874','catherine_egan_ireland_1876','ellen_egan_ireland_1878','jeremiah_egan_ireland_1880','margaret_egan_ireland_1882','denis_egan_coilbwee','hanora_egan_ireland_1889'}
def children(pid,confidence=None):
 return {x['to'] for x in r if x['from']==pid and x['type']=='parent' and (confidence is None or x['confidence']==confidence)}
for pid in ('john_egan_coilbwee_elder','ellen_dee_egan'):assert children(pid,'documented')==elder
siblings={'john_egan_coilbee_1918','ellen_egan_coilbee_1920','patrick_egan_coilbee_1922','michael_francis_egan_coilbee_1923'}
for pid in ('denis_egan_coilbwee','margaret_daly_egan'):assert siblings<=children(pid,'documented')
for x in siblings:assert any('record_id=cibi-' in u and 'civil birth' in d['source_catalog'].get(u,{}).get('label','') for u in p[x]['sources'])
assert p['patrick_egan_coilbee_1922']['death']=='1922' and any('4390318.pdf' in x for x in p['patrick_egan_coilbee_1922']['sources'])
assert 'william_egan_coilbee_1926' in children('denis_egan_coilbwee','documented')
assert 'william_egan_coilbee_1926' in children('margaret_daly_egan','tentative')
dalys={'patrick_daly_coolnaleen_1888','john_daly_coolnaleen_1890','timothy_daly_coolnaleen_1893','mary_daly_coolnaleen_1895','cornelius_daly_coolnaleen_1907','bridget_daly_coolnaleen_1909'}
assert dalys|{'michael_daly_coolnaleen_1900','margaret_daly_egan'}<=children('michael_daly_coolnaleen','documented')
assert dalys-{'cornelius_daly_coolnaleen_1907','bridget_daly_coolnaleen_1909','mary_daly_coolnaleen_1895'}<=children('mary_murphy_daly','tentative')
newly_verified={'cornelius_daly_coolnaleen_1907','bridget_daly_coolnaleen_1909','johanna_daly_coolnaleen_1903','denis_daly_coolnaleen_1911'}
for pid in ('michael_daly_coolnaleen','mary_murphy_daly'):assert newly_verified<=children(pid,'documented')
assert p['john_egan_coilbee_1918']['death']=='1936'
assert p['edward_jacob']['birth']=='1938' and any('1935' in n for n in p['edward_jacob']['notes'])
assert any('88174' in n for n in p['theodore_kramer_jacob']['notes']) and any('94508' in n for n in p['theodore_kramer_jacob']['notes'])
assert {'michael_daly_coolnaleen_1900','margaret_daly_egan'}<=children('mary_murphy_daly','documented')
assert p['mary_murphy_daly']['death']=='1934'
assert sum(x['type']=='possible_same_person' and {x['from'],x['to']}=={'john_egan_ireland_1874','john_egan'} and x['confidence']=='tentative' for x in r)==1
assert not children('john_egan_ireland_1874')
assert p['john_egan']['birth']=='c. 1877?' and p['john_egan_ireland_1874']['birth']=='1874'
assert any('1874' in n and 'age' in n.lower() for n in p['john_egan']['notes'])
assert children('mary_pat_egan','secondary')=={'phil','kelay','steve','trish','mary_jacob_infant'}
assert {'phil','kelay','steve','trish','mary_jacob_infant'}<=children('edward_jacob','secondary')
assert 'at birth' in p['mary_jacob_infant']['death']
print(f'Source integrity PASS: {len(p)} unique people, {len(r)} unique links; CSV parity, documented births, census/biological uncertainty, unmerged identity.')
assert 'oscar_r_freund' in children('henry_gs_freund','secondary')
assert 'oscar_r_freund' in children('mary_carroll_freund','secondary')
assert 'henry_gs_freund' in children('henry_j_freund','documented')
assert 'henry_gs_freund' in children('christina_freund','documented')
assert any('Oscar S' in n for n in p['oscar_r_freund']['notes'])
assert 'mary_egan' in children('john_egan','documented')
assert p['clara_i_weisser']['name']=='Clara Isabel Weisser'
assert p['john_j_weisser']['death']=='1945'
assert p['adam_bittner']['death']=='before Jan 26, 1951'
assert p['patrick_daly_coolnaleen']['death']=='1908'
assert 'michael_daly_coolnaleen' in children('patrick_daly_coolnaleen','documented')
assert 'michael_daly_coolnaleen' in children('mary_hart_daly','secondary')
assert p['michael_daly_coolnaleen']['birth']=='1866' and any('age' in n.lower() and 'discrepancy' in n for n in p['michael_daly_coolnaleen']['notes'])
assert p['mary_murphy_daly']['birth']=='c. 1868'
assert 'mary_murphy_daly' in children('john_murphy_coolnaleen','documented')
assert children('mary_mccarthy_coolnaleen','secondary')=={'mary_murphy_daly'}
assert not children('mary_mccarthy_coolnaleen','documented')
assert not any(x['type']=='partner' and 'mary_mccarthy_coolnaleen' in (x['from'],x['to']) for x in r)
assert any('original church image is unavailable' in n.lower() and 'not proof of exact birth date' in n.lower() for n in p['mary_murphy_daly']['notes'])
assert any('22668' in u for u in p['mary_mccarthy_coolnaleen']['sources'])

assert p['mary_daly_coolnaleen_1895']['birth']=='18 May 1895'
for pid in ('michael_daly_coolnaleen','mary_murphy_daly'):assert 'mary_daly_coolnaleen_1895' in children(pid,'documented')
assert any('1834836.pdf' in u for u in p['mary_daly_coolnaleen_1895']['sources'])
for pid in ('mary_mccarthy_coolnaleen','john_murphy_coolnaleen','mary_murphy_daly'):assert any('2170163.pdf' in u for u in p[pid]['sources'])
assert any('Charles Murphy' in x['note'] and x['confidence']=='secondary' for x in r if x['from']=='mary_mccarthy_coolnaleen' and x['to']=='mary_murphy_daly')
for pid in ('henry_gs_freund','mary_carroll_freund','oscar_r_freund'):assert any('soundex1910pa149/page/n28' in u for u in p[pid]['sources'])
assert 'oscar_r_freund' not in children('henry_gs_freund','documented')
assert 'oscar_r_freund' not in children('mary_carroll_freund','documented')
for pid in ('edward_j_cochran','edward_cochran_elder'):assert any('dBFNAAAAMAAJ' in u for u in p[pid]['sources'])
assert p['john_murphy_coolnaleen']['birth']=='c. 1826'
assert p['mary_mccarthy_coolnaleen']['death']==''
for pid in ('john_murphy_coolnaleen','mary_mccarthy_coolnaleen','mary_murphy_daly'):assert any('nai000882087' in u for u in p[pid]['sources'])
