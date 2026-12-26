import test from 'node:test';
import { strict as assert } from 'node:assert';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const box={module:{},URL};
runInNewContext(readFileSync(new URL('../docs/match-cut.js',import.meta.url),'utf8'),box);
const {matchPlan,exampleURL,builderURL,ratesURL}=box.module.exports;
const defaults={first:'Apple',second:'Moon',place:'33',size:'18',shape:'circle',seconds:'3',fps:'24'};
test('each available timing gives a gapless cut',()=>{
  for(const fps of [24,25,30,50,60]) for(let s=1;s<=6;s++){
    const result=matchPlan({...defaults,fps:String(fps),seconds:String(s)});
    assert.ok(result.cut.includes('frame '+s*fps+' to B on frame '+(s*fps+1)+'. End on frame '+2*s*fps+'.'));
    assert.equal(result.a.split('.')[1],result.b.split('.')[1]);
  }
  assert.equal(matchPlan({...defaults,first:'  '}),null);
});
test('referral preserves only published channel names',()=>{
  for(const name of ['blogger','youtube','facebook','mastodon','wordpress','github']){
    assert.equal(new URL(exampleURL(name)).searchParams.get('utm_source'),name);
    assert.equal(ratesURL(name),'https://seedancecheap.com/studio2/?utm_source='+name+'&utm_medium=referral&utm_campaign=match_cut#models');
    assert.equal(builderURL(name),'https://seedancecheap.com/characters?utm_source='+name+'&utm_medium=referral&utm_campaign=match_cut&utm_content=character_builder#builder');
  }
  assert.equal(exampleURL('untrusted?example=1'),exampleURL(null));
});
