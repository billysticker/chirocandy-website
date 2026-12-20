import test from 'node:test';
import assert from 'node:assert/strict';
import { createDepositService, TERMS_VERSION } from '../src/lib/deposit-contact.mjs';
const origin = 'https://sandbox.example.invalid';
const location = 'test-location';
const email = 'billing@example.invalid';
const contact = { id: 'existing-01', email, locationId: location };
const input = { sessionKey: 'stub', saveCard:true, consentVersion:TERMS_VERSION, firstName:'A',lastName:'B',practice:'Example'};
function setup({enabled=true, kind='existing', contacts=[contact], complete=true, verified=true, expired=false, url=origin+'/hostedpaymentpage?id=sandbox', record=null, vault=false}={}) {
  const calls=[]; const attempt={reference:'sandbox-ref',contactExternalId:'create-once',async bind(a){calls.push(['bind',a]);}};
  const service=createDepositService({enabled,merchantLocation:location,hostedOrigin:origin,
    sessions:{async verified(){return verified ? {kind,id:'test-session',email:' Billing@Example.Invalid ',expiresAt:Date.now()+(expired?-1000:10000)} : null;}},
    attempts:{async withOpenCheckout(_, cb){return cb(attempt);}},
    fortis:{
      async findContacts(p){calls.push(['find',p]);return {complete, contacts};},
      async createContact(p){calls.push(['create',p]);return {...contact,id:'new-01'};},
      async issueHostedCheckout(p){calls.push(['issue',p]);return url;},
      async findDeposit(){return record;},
      async vaultBelongsTo(){return vault;}
    }});
  return {service,calls};
}
test('feature gate, no verified email, and expired email all refuse checkout before provider access',async()=>{
  for(const opt of [{enabled:false},{verified:false},{expired:true}]) {
    const {service,calls}=setup(opt); assert.notEqual((await service.checkout(input)).status,'ready'); assert.deepEqual(calls,[]);
  }
});
test('existing email uses the exact existing contact and persists consent before issuing',async()=>{
  const {service,calls}=setup(); assert.equal((await service.checkout(input)).status,'ready');
  assert.deepEqual(calls.map(x=>x[0]),['find','bind','issue']);
  assert.equal(calls[1][1].approvedForLaterCharges,false); assert.equal(calls[2][1].contactId,contact.id);
  assert.equal(calls[2][1].amountCents,50000); assert.equal(calls[2][1].saveCard,true);
});
test('no opt-in yields a one-time checkout; outdated assent does not authorize vaulting',async()=>{
  let {service,calls}=setup(); await service.checkout({...input,saveCard:false,consentVersion:null});assert.equal(calls.at(-1)[1].saveCard,false);
  ({service,calls}=setup()); assert.equal((await service.checkout({...input,consentVersion:'obsolete'})).status,'consent-required');assert.deepEqual(calls,[]);
});
test('new customer creates a Fortis contact; existing match on new path does not duplicate',async()=>{
  for(const contacts of [[],[contact]]) {
    const {service,calls}=setup({kind:'new',contacts});assert.equal((await service.checkout(input)).status,'ready');
    assert.equal(calls.filter(x=>x[0]==='create').length,contacts.length?0:1);
    assert.equal(calls.at(-1)[1].contactId,contacts.length?'existing-01':'new-01');
  }
});
test('missing existing, ambiguous, incomplete and wrong-location lookups do not open checkout',async()=>{
  for(const opt of [{contacts:[]},{contacts:[contact,{...contact,id:'another'}]},{complete:false},{contacts:[{...contact,locationId:'other'}]}]) {
    const {service,calls}=setup(opt);assert.equal((await service.checkout(input)).status,'needs-review');assert.deepEqual(calls.map(x=>x[0]),['find']);
  }
});
test('new contact details are required and an off-origin payment URL is not returned',async()=>{
  let {service,calls}=setup({kind:'new',contacts:[]});assert.equal((await service.checkout({...input,practice:''})).status,'details-required');
  assert.deepEqual(calls.map(x=>x[0]),['find']);
  ({service}=setup({url:'https://wrong.example.invalid/hostedpaymentpage'})); assert.equal((await service.checkout(input)).status,'unavailable');
});
test('payment alone is not a saved card; verifies the vault against the matched contact',async()=>{
  const attempt={reference:'sandbox-ref',contactId:contact.id,saveCard:true};
  const approved={contactId:contact.id,locationId:location,reference:attempt.reference,amountCents:50000,currency:'USD',kind:'sale',status:'approved'};
  for(const opt of [{record:approved,vault:true},{record:{...approved,vaultId:'test-vault'},vault:false}]) {
    const {service}=setup(opt); assert.deepEqual(await service.reconcile(attempt),{status:'deposit-paid',cardSaved:false});
  }
  let {service}=setup({record:{...approved,vaultId:'test-vault'},vault:true}); assert.deepEqual(await service.reconcile(attempt),{status:'deposit-paid',cardSaved:true});
  ({service}=setup({record:{...approved,status:'declined',vaultId:'test-vault'},vault:true})); assert.deepEqual(await service.reconcile(attempt),{status:'unconfirmed',cardSaved:false});
});
