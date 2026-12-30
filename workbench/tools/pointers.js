(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "pointer-lookup",
      title: "JSON Pointer lookup",
      description: "Resolve a list of JSON Pointer paths; report missing paths separately from null.",
      group: "JSON utilities",
      example: {
        "document": {
          "items": [
            {
              "id": 42
            }
          ]
        },
        "paths": [
          "/items/0/id",
          "/missing"
        ]
      },
      run(input) {
        c.fields(input,["document","paths"]);
        const paths=c.list(input.paths,"Paths",200);
        c.unique(paths,"Paths");
        const results=paths.map(path=>{
          const result=c.get(input.document,path);
          return result.found ? {path,found:true,type:c.kind(result.value),value:result.value} : {path,found:false};
        });
        return {results,found:results.filter(row=>row.found).length,missing:results.filter(row=>!row.found).length};
      }
    },
    {
      id: "json-patch",
      title: "Apply JSON Patch subset",
      description: "Apply add, replace, remove and test atomically on a copy; reject unsupported operations.",
      group: "JSON utilities",
      example: {
        "document": {
          "name": "Old",
          "items": [
            1
          ]
        },
        "operations": [
          {
            "op": "replace",
            "path": "/name",
            "value": "New"
          },
          {
            "op": "add",
            "path": "/items/-",
            "value": 2
          }
        ]
      },
      run(input) {
        c.fields(input,["document","operations"]);
        let document=c.clone(input.document);
        const operations=c.list(input.operations,"Operations",200);
        for(const operation of operations){
          c.object(operation);
          const op=c.choice(operation.op,["add","replace","remove","test"],"Operation");
          const parts=c.tokens(operation.path);
          if(op!=="remove"&&!c.own(operation,"value")) c.fail("Operation value is required.");
          const prior=c.get(document,operation.path);
          if(op==="test"){
            if(!prior.found||!c.equal(prior.value,operation.value)) c.fail("Patch test failed at "+operation.path);
            continue;
          }
          if(!parts.length){
            if(op==="remove") c.fail("Cannot remove the root document.");
            document=c.clone(operation.value);
            continue;
          }
          const key=parts.pop();
          const parentPath=parts.reduce(c.pointer,"");
          const parent=c.get(document,parentPath);
          if(!parent.found||parent.value===null||typeof parent.value!=="object") c.fail("Patch parent not found.");
          const target=parent.value;
          if(Array.isArray(target)){
            if(op==="add"&&key==="-"){target.push(c.clone(operation.value));continue;}
            if(!/^(0|[1-9]\d*)$/.test(key)) c.fail("Invalid array index.");
            const index=Number(key);
            if(index>target.length||(op!=="add"&&index===target.length))c.fail("Array index out of range.");
            if(op==="add")target.splice(index,0,c.clone(operation.value));
            else if(op==="remove")target.splice(index,1);
            else target[index]=c.clone(operation.value);
          }else{
            if(op!=="add"&&!c.own(target,key))c.fail("Path not found.");
            if(op==="remove")delete target[key];
            else Object.defineProperty(target,key,{value:c.clone(operation.value),enumerable:true,configurable:true,writable:true});
          }
        }
        return {document,operations:operations.length};
      }
    },
    {
      id: "json-inventory",
      title: "Payload path inventory",
      description: "Enumerate JSON Pointer paths and types without including actual scalar values.",
      group: "JSON utilities",
      example: {
        "document": {
          "id": 1,
          "items": [
            {
              "name": "A"
            },
            {
              "name": "B"
            }
          ]
        }
      },
      run(input) {
        c.fields(input,["document"]);
        const paths=[];
        let maxDepth=0;
        c.walk(input.document,(value,path)=>{
          const depth=c.tokens(path).length;
          maxDepth=Math.max(maxDepth,depth);
          const entry={path,type:c.kind(value),depth};
          if(Array.isArray(value))entry.length=value.length;
          if(c.kind(value)==="object")entry.properties=Object.keys(value).length;
          paths.push(entry);
        });
        return {nodes:paths.length,maxDepth,types:c.countBy(paths,row=>row.type),paths};
      }
    },
  ];
});
