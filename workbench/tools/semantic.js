(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "value-diff",
      title: "Value-aware JSON diff",
      description: "Compare full JSON values; optionally ignore exact JSON Pointer paths and apply numeric tolerance.",
      group: "Comparison",
      example: {
        "baseline": {
          "total": 10,
          "name": "A"
        },
        "candidate": {
          "total": 10.02,
          "name": "B"
        },
        "tolerance": 0.05
      },
      run(input) {
        c.fields(input,["baseline","candidate"]);
        const tolerance=c.number(input.tolerance??0,"Tolerance");
        const ignored=new Set(c.list(input.ignore??[],"Ignored paths",200));
        for(const p of ignored)c.tokens(p);
        const changes=[];
        function compare(a,b,path){
          if(ignored.has(path))return;
          if(c.kind(a)!==c.kind(b)){changes.push({path,kind:"typeChanged",before:c.kind(a),after:c.kind(b)});return;}
          if(typeof a==="number"&&Math.abs(a-b)<=tolerance)return;
          if(a===null||typeof a!=="object"){
            if(!c.equal(a,b))changes.push({path,kind:"valueChanged"});
            return;
          }
          const keys=new Set([...Object.keys(a),...Object.keys(b)]);
          for(const key of keys){
            const at=c.pointer(path,key);
            if(ignored.has(at))continue;
            if(!c.own(a,key))changes.push({path:at,kind:"added",after:c.kind(b[key])});
            else if(!c.own(b,key))changes.push({path:at,kind:"removed",before:c.kind(a[key])});
            else compare(a[key],b[key],at);
          }
        }
        compare(input.baseline,input.candidate,"");
        return {total:changes.length,changes,byKind:c.countBy(changes,row=>row.kind)};
      }
    },
    {
      id: "keyed-compare",
      title: "Keyed collection comparison",
      description: "Compare records by unique string or numeric ID instead of their array position.",
      group: "Comparison",
      example: {
        "baseline": [
          {
            "id": 1,
            "price": 10
          },
          {
            "id": 2,
            "price": 20
          }
        ],
        "candidate": [
          {
            "id": 2,
            "price": 25
          },
          {
            "id": 3,
            "price": 30
          }
        ],
        "key": "id"
      },
      run(input) {
        c.fields(input,["baseline","candidate","key"]);
        const key=c.text(input.key,"Key",100);
        function index(rows){
          const indexed=new Map();
          for(const row of c.list(rows,"Rows",1000)){
            c.object(row);
            if(!c.own(row,key)||!["string","number"].includes(typeof row[key]))c.fail("Every row requires a scalar identity.");
            const id=c.canonical(row[key]);
            if(indexed.has(id))c.fail("Duplicate identity.");
            indexed.set(id,row);
          }
          return indexed;
        }
        const baseline=index(input.baseline),candidate=index(input.candidate);
        const added=[],removed=[],changed=[],unchanged=[];
        for(const [id,row] of baseline){
          if(!candidate.has(id))removed.push(row[key]);
          else if(c.equal(row,candidate.get(id)))unchanged.push(row[key]);
          else changed.push({identity:row[key],fields:[...new Set([...Object.keys(row),...Object.keys(candidate.get(id))])].filter(field=>!c.equal(row[field],candidate.get(id)[field]))});
        }
        for(const [id,row] of candidate)if(!baseline.has(id))added.push(row[key]);
        return {added,removed,changed,unchanged,counts:{added:added.length,removed:removed.length,changed:changed.length,unchanged:unchanged.length}};
      }
    },
    {
      id: "array-multiset",
      title: "Order-independent array comparison",
      description: "Compare duplicate-aware item multiplicities without losing repeated records.",
      group: "Comparison",
      example: {
        "baseline": [
          "a",
          "a",
          "b"
        ],
        "candidate": [
          "b",
          "a",
          "c"
        ]
      },
      run(input) {
        c.fields(input,["baseline","candidate"]);
        const left=c.list(input.baseline,"Baseline",2000),right=c.list(input.candidate,"Candidate",2000);
        function tally(rows){
          const counts=new Map();
          for(const row of rows){const key=c.canonical(row);counts.set(key,(counts.get(key)||0)+1);}
          return counts;
        }
        const a=tally(left),b=tally(right),changes=[];
        for(const key of new Set([...a.keys(),...b.keys()])){
         const before=a.get(key)||0,after=b.get(key)||0;
         if(before!==after)changes.push({value:JSON.parse(key),before,after,delta:after-before});
        }
        return {equal:changes.length===0,changes,baselineCount:left.length,candidateCount:right.length};
      }
    },
  ];
});
