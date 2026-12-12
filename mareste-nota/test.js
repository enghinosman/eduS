const SAVE_URL = "https://script.google.com/macros/s/AKfycbypi8BtOSB6-mPD5q6ncIYqvS5A3sfgJhf-9wTH_qKXKusYSiqg5ZoxzlHs32UPaT4T/exec";
const questions = [
 {q:"Ce este un stereotip?",a:["O părere generalizată despre membrii unui grup","O informație verificată despre fiecare persoană","O regulă stabilită de lege"],c:0,e:"Stereotipul este o idee simplificată și generalizată despre o categorie de persoane."},
 {q:"Ce este o prejudecată?",a:["O decizie luată după analizarea faptelor","O părere formată dinainte, fără cunoașterea suficientă a persoanei","O formă de ajutor"],c:1,e:"Prejudecata este o atitudine sau o judecată preconcepută, adesea bazată pe stereotipuri."},
 {q:"Când apare discriminarea?",a:["Când tratăm pe toată lumea cu respect","Când ascultăm o opinie diferită","Când o persoană este tratată nedrept din cauza apartenenței la un grup"],c:2,e:"Discriminarea presupune un tratament inegal sau nedrept pe baza unor caracteristici precum etnia, genul sau religia."},
 {q:"Care dintre următoarele este un exemplu de stereotip?",a:["Toți copiii dintr-un anumit oraș sunt nepoliticoși","Fiecare copil are propriile calități","Nu putem cunoaște un om doar după înfățișare"],c:0,e:"Afirmația generalizează comportamentul tuturor membrilor unui grup."},
 {q:"Cum este cel mai bine să reacționăm când întâlnim o persoană diferită de noi?",a:["Să o evităm","Să o tratăm cu respect și să încercăm să o cunoaștem","Să presupunem că știm cum este"],c:1,e:"Respectul și dialogul ne ajută să cunoaștem persoana, fără să o judecăm după aparențe."},
 {q:"Care afirmație este corectă?",a:["Toți membrii unui grup au aceleași aptitudini","Aspectul fizic ne arată caracterul unei persoane","Fiecare persoană este unică și trebuie apreciată individual"],c:2,e:"Oamenii sunt diferiți; nu trebuie să presupunem că au aceleași trăsături doar pentru că fac parte dintr-un grup."},
 {q:"Ce înseamnă incluziunea?",a:["Implicarea și acceptarea tuturor persoanelor","Separarea celor care sunt diferiți","Alegerea doar a persoanelor asemănătoare"],c:0,e:"Incluziunea înseamnă ca fiecare persoană să se simtă acceptată și să poată participa."},
 {q:"Un coleg este exclus dintr-un joc din cauza originii sale. Ce situație observăm?",a:["O glumă nevinovată","Discriminare","O competiție corectă"],c:1,e:"Excluderea pe baza originii este o formă de discriminare."},
 {q:"Ce putem face pentru a combate prejudecățile?",a:["Să răspândim zvonuri","Să evităm persoanele diferite","Să verificăm informațiile și să cunoaștem oamenii individual"],c:2,e:"Informarea corectă și contactul direct ne ajută să renunțăm la ideile preconcepute."},
 {q:"Care comportament arată respect față de diversitate?",a:["Ascultăm opiniile celorlalți chiar dacă sunt diferite","Râdem de obiceiurile altora","Considerăm că doar modul nostru de viață este corect"],c:0,e:"Respectul presupune să acceptăm diferențele și să îi tratăm pe ceilalți cu demnitate."}
];

const form=document.querySelector("#quiz-form");
const questionsBox=document.querySelector("#questions");
const result=document.querySelector("#result");
const counter=document.querySelector("#counter");
const progress=document.querySelector("#progress");
const nameInput=document.querySelector("#student-name");
const classInput=document.querySelector("#student-class");
const emailInput=document.querySelector("#student-email");
const consentInput=document.querySelector("#privacy-consent");
const saveStatus=document.querySelector("#save-status");
const sessionId=(crypto.randomUUID ? crypto.randomUUID() : "sess-"+Date.now()+"-"+Math.random().toString(36).slice(2));
let submitted=false;
let saveTimer=null;
let lastActionAt=0;

function getAnswers(){
 return questions.map((_,i)=>{
  const selected=form.querySelector(`input[name="q${i}"]:checked`);
  return selected ? Number(selected.value) : null;
 });
}
function studentData(action){
 return {
  action,
  sessionId,
  studentName:nameInput.value.trim(),
  className:classInput.value,
  studentEmail:emailInput.value.trim(),
  testName:"Respect și diversitate – clasa a V-a",
  answers:getAnswers()
 };
}
function detailsAreReady(){
 return nameInput.value.trim().length>=2 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim()) &&
  consentInput.checked;
}
function sendToSheet(action){
 const payload=studentData(action);
 // Cerere simplă cross-origin: Apps Script primește JSON, dar browserul nu permite citirea răspunsului.
 return fetch(SAVE_URL,{
  method:"POST",
  mode:"no-cors",
  headers:{"Content-Type":"text/plain;charset=UTF-8"},
  body:JSON.stringify(payload)
 });
}
function scheduleSave(){
 if(submitted || !detailsAreReady()) return;
 clearTimeout(saveTimer);
 saveStatus.textContent="Salvare automată în curs…";
 saveTimer=setTimeout(()=>{
  sendToSheet("save")
   .then(()=>{saveStatus.textContent="Salvarea a fost trimisă. Continuă testul; răspunsurile se vor retrimite automat."})
   .catch(()=>{saveStatus.textContent="Nu s-a putut trimite salvarea. Verifică conexiunea la internet."});
 },700);
}
function render(){
 questionsBox.innerHTML=questions.map((item,i)=>`<article class="question" data-question="${i}"><h3><span class="number">${i+1}.</span>${item.q}</h3><div class="answers">${item.a.map((answer,j)=>`<label class="answer"><input type="radio" name="q${i}" value="${j}"><span>${answer}</span></label>`).join("")}</div><div class="feedback"></div></article>`).join("");
 updateProgress();
}
function updateProgress(){
 const count=getAnswers().filter(v=>v!==null).length;
 counter.textContent=`${count} / ${questions.length}`;
 progress.style.width=(count/questions.length*100)+"%";
}
form.addEventListener("change",()=>{
 if(!submitted){updateProgress();scheduleSave();}
});
[nameInput,classInput,emailInput,consentInput].forEach(el=>{
 el.addEventListener("input",scheduleSave);
 el.addEventListener("change",scheduleSave);
});
form.addEventListener("submit",event=>{
 event.preventDefault();
 if(submitted)return;
 if(!detailsAreReady()){
  result.hidden=false;
  result.innerHTML="<h3>Completează datele elevului</h3><p>Introdu numele, clasa și o adresă de e-mail validă, apoi bifează acordul privind folosirea datelor.</p>";
  document.querySelector(".student-details").scrollIntoView({behavior:"smooth",block:"center"});
  return;
 }
 const answers=getAnswers();
 const unanswered=answers.filter(v=>v===null).length;
 if(unanswered){
  result.hidden=false;
  result.innerHTML=`<h3>Mai ai de completat!</h3><p>Ai ${unanswered} ${unanswered===1?"întrebare fără răspuns":"întrebări fără răspuns"}. Completează-le înainte de verificare.</p>`;
  return;
 }
 let score=0;
 questions.forEach((item,i)=>{
  const selected=answers[i];
  const card=questionsBox.querySelector(`[data-question="${i}"]`);
  card.querySelectorAll(".answer").forEach((label,j)=>{
   label.querySelector("input").disabled=true;
   if(j===item.c)label.classList.add("correct");
   if(j===selected&&selected!==item.c)label.classList.add("wrong");
  });
  if(selected===item.c)score++;
  card.querySelector(".feedback").innerHTML=`<p class="explanation"><strong>${selected===item.c?"Corect!":"Răspuns corect: "+item.a[item.c]}</strong> ${item.e}</p>`;
 });
 submitted=true;
 clearTimeout(saveTimer);
 const grade=(1+score*0.9).toFixed(2).replace(".",",");
 result.hidden=false;
 result.innerHTML=`<h3>Test finalizat!</h3><div class="score">${score} / ${questions.length}</div><p>Ai răspuns corect la ${score} din 10 întrebări.</p><p><strong>Notă orientativă: ${grade}</strong> (calculată proporțional, fără a înlocui evaluarea profesorului).</p><p class="hint">Răspunsurile corecte sunt marcate cu verde, iar cele greșite cu roșu. Citește explicațiile pentru recapitulare.</p><p class="save-status">Trimiterea rezultatului către registru și a rapoartelor prin e-mail a fost inițiată. Verifică inboxul și folderul Spam.</p>`;
 saveStatus.textContent="Test finalizat. Se trimite raportul…";
 sendToSheet("finalize")
  .then(()=>{saveStatus.textContent="Cererea de finalizare a fost trimisă."})
  .catch(()=>{saveStatus.textContent="Nu s-a putut trimite cererea. Anunță profesorul."});
 result.scrollIntoView({behavior:"smooth",block:"center"});
});
document.querySelector("#reset").addEventListener("click",()=>{
 submitted=false;
 result.hidden=true;
 result.innerHTML="";
 render();
 scheduleSave();
});
document.querySelectorAll(".class-card").forEach(button=>button.addEventListener("click",()=>{
 const level=button.dataset.class;
 document.querySelectorAll(".class-card").forEach(b=>{b.classList.toggle("active",b===button);b.setAttribute("aria-pressed",String(b===button));});
 const msg=document.querySelector("#class-message");
 if(level==="5"){
  msg.textContent="Ai selectat clasa a V-a. Succes!";
  document.querySelector("#quiz").hidden=false;
  classInput.value="V";
 }else{
  msg.textContent=`Testul pentru clasa a ${level}-a este în pregătire. Momentan este disponibil testul clasei a V-a.`;
  document.querySelector("#quiz").hidden=true;
 }
}));
render();