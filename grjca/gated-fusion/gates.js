(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const examples=[[0,0,0,0,0,0,0],[.24,0,-.1,.18,0,.06,0],[0,0,.25,0,0,0,0]];
  const buttons=Array.from(document.querySelectorAll('[data-example]'));
  const names=['Input','Round 1','Round 2'];
  const inputs=[];
  function controls(parent,labels){
    const list=labels.map(name=>{
      const row=document.createElement('label'),value=document.createElement('span'),input=document.createElement('input');
      Object.assign(input,{type:'range',min:'-0.3',max:'0.3',step:'0.01',value:'0'});
      input.setAttribute('aria-label',get(parent).previousElementSibling.textContent+' · '+name+' logit');
      row.append(name,value,input);
      get(parent).append(row);
      input.addEventListener('input',render);
      inputs.push(input);
      return {input,value};
    });
    return ()=>{
      const raw=list.map(({input,value})=>{
        const x=Number(input.value);
        value.textContent=x.toFixed(2);
        return Math.exp(x/.1);
      });
      const total=raw.reduce((a,b)=>a+b,0);
      return raw.map(x=>x/total);
    };
  }
  const three=controls('three',names), early=controls('early',names.slice(0,2)), late=controls('late',['Stage 1','Stage 2']);
  function bars(id,labels,weights){
    const box=get(id);
    box.replaceChildren();
    weights.forEach((v,k)=>{
      const row=document.createElement('div'),track=document.createElement('span'),bar=document.createElement('i'),share=document.createElement('b');
      row.className='piece';
      track.className='track';
      bar.style.width=(100*v)+'%';
      share.textContent=(100*v).toFixed(1)+'%';
      track.append(bar);
      row.append(labels[k],share,track);
      box.append(row);
    });
  }
  const print=v=>(Math.round((v+Number.EPSILON)*10000)/10000).toFixed(4);
  function render(){
    const w=three(),u=early(),v=late();
    const linear=.8*w[0]+.35*w[1]-.4*w[2],stage1=Math.max(0,.8*u[0]+.35*u[1]),stage2=Math.max(0,linear);
    const result=Math.max(0,v[0]*stage1+v[1]*stage2);
    bars('shares',names,w);
    bars('hierShares',['Stage 1 · '+print(stage1),'Stage 2 · '+print(stage2)],v);
    get('direct').textContent=print(stage2);
    get('hier').textContent=print(result);
    get('equation').textContent='ReLU('+print(w[0])+' × 0.80 + '+print(w[1])+' × 0.35 − '+print(w[2])+' × 0.40) ≈ ReLU('+print(linear)+')';
    get('hierEq').textContent='ReLU('+print(v[0])+' × '+print(stage1)+' + '+print(v[1])+' × '+print(stage2)+')';
    get('reading').textContent=linear<0?'The negative mixture is clipped to zero. Only the earlier stage contributes a positive value to the hierarchical output.':'The earlier stage gives '+print(stage1)+'. The final gate puts '+(v[0]*100).toFixed(1)+'% of its weight on that value and the rest on the three-way mixture.';
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(inputs.every((el,k)=>Number(el.value)===examples[i][k]))));
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>{inputs.forEach((el,k)=>el.value=examples[i][k]);render();}));
  render();
  get('mix').hidden=false;
})();
