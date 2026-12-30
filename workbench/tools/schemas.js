(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "schema-infer",
      title: "Multi-sample schema inference",
      description: "Draft types and required keys from every sample; mixed types remain unrestricted.",
      group: "Schema engineering",
      example: {
        "samples": [
          {
            "id": 1,
            "name": "A"
          },
          {
            "id": 2
          }
        ]
      },
      run(input) {
        const samples=c.list(input.samples,"Samples",100);
        if(!samples.length)c.fail("At least one sample is required.");
        let mixed=0;
        function infer(values){
          const types=new Set(values.map(c.kind));
          if(types.size!==1){mixed++;return {};}
          const type=[...types][0];
          if(type==="object"){
            const keys=[...new Set(values.flatMap(Object.keys))];
            const properties=Object.fromEntries(keys.map(key=>[key,infer(values.filter(value=>c.own(value,key)).map(value=>value[key]))]));
            return {type,properties,required:keys.filter(key=>values.every(value=>c.own(value,key)))};
          }
          if(type==="array"){
            const items=values.flat();
            return items.length?{type,items:infer(items)}:{type};
          }
          return {type};
        }
        return {schema:infer(samples),sampleCount:samples.length,mixedPaths:mixed};
      }
    },
    {
      id: "field-coverage",
      title: "Observed field coverage",
      description: "Measure how often specified JSON Pointer fields occur across sample responses.",
      group: "Schema engineering",
      example: {
        "samples": [
          {
            "id": 1,
            "name": "A"
          },
          {
            "id": 2
          }
        ],
        "paths": [
          "/id",
          "/name"
        ]
      },
      run(input) {
        const samples=c.list(input.samples,"Samples",200);
        const paths=c.list(input.paths,"Paths",200);
        c.unique(paths,"Paths");
        const fields=paths.map(path=>{
          const found=samples.map(sample=>c.get(sample,path)).filter(result=>result.found);
          return {path,present:found.length,missing:samples.length-found.length,coverage:c.ratio(found.length,samples.length),types:c.countBy(found,row=>c.kind(row.value))};
        });
        return {samples:samples.length,fields,fullyCovered:fields.filter(row=>samples.length&&row.missing===0).length};
      }
    },
    {
      id: "schema-change-review",
      title: "Schema compatibility review",
      description: "Flag changes in supported object properties, required keys, types, bounds and enum restrictions. Manual review remains necessary.",
      group: "Schema engineering",
      example: {
        "baseline": {
          "type": "object",
          "properties": {
            "id": {
              "type": "number"
            }
          },
          "required": [
            "id"
          ]
        },
        "candidate": {
          "type": "object",
          "properties": {
            "id": {
              "type": "integer"
            },
            "name": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "name"
          ]
        }
      },
      run(input) {
        c.fields(input,["baseline","candidate"]);
        const findings=[];
        function emit(path,kind,detail){ findings.push({path,kind,detail}); }
        function visit(before,after,path){
         c.object(before,"Baseline rule");c.object(after,"Candidate rule");
         if(before.type!==after.type)emit(path,"review","Type constraint changed");
         const oldRequired=new Set(c.list(before.required??[],"Required",500));
         for(const key of c.list(after.required??[],"Required",500))if(!oldRequired.has(key))emit(c.pointer(path,key),"potentialBreak","New required property");
         const a=before.properties??{},b=after.properties??{};c.object(a);c.object(b);
         for(const key of Object.keys(a)){
           if(!c.own(b,key))emit(c.pointer(path,key),"review","Property definition removed");
           else visit(a[key],b[key],c.pointer(path,key));
         }
         for(const key of Object.keys(b))if(!c.own(a,key))emit(c.pointer(path,key),"addition","Property definition added");
         for(const key of ["minimum","minItems","minLength"])if(Number.isFinite(after[key])&&(!Number.isFinite(before[key])||after[key]>before[key]))emit(path,"potentialBreak","Lower bound tightened: "+key);
         for(const key of ["maximum","maxItems","maxLength"])if(Number.isFinite(after[key])&&(!Number.isFinite(before[key])||after[key]<before[key]))emit(path,"potentialBreak","Upper bound tightened: "+key);
         if(after.additionalProperties===false&&before.additionalProperties!==false)emit(path,"potentialBreak","Additional properties restricted");
         if(Array.isArray(after.enum)&&(!Array.isArray(before.enum)||before.enum.some(value=>!after.enum.some(next=>c.equal(value,next)))))emit(path,"potentialBreak","Enum choices restricted");
         if(before.items&&after.items)visit(before.items,after.items,c.pointer(path,"items"));
         else if(!!before.items!==!!after.items)emit(path,"review","Item constraint changed");
        }
        visit(input.baseline,input.candidate,"");
        return {findings,potentialBreaks:findings.filter(row=>row.kind==="potentialBreak").length,review:findings.filter(row=>row.kind==="review").length};
      }
    },
  ];
});
