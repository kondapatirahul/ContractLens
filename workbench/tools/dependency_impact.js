(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "dependency-impact",
      title: "Dependency impact traversal",
      description: "Find transitive consumers of a changed service with shortest distances.",
      group: "Dependencies",
      example: {
        "changed": [
          "api"
        ],
        "edges": [
          {
            "consumer": "web",
            "provider": "api"
          },
          {
            "consumer": "mobile",
            "provider": "api"
          },
          {
            "consumer": "portal",
            "provider": "web"
          }
        ]
      },
      run(input) {
        c.fields(input,["changed","edges"]);
        const reverse=new Map();
        for(const edge of c.list(input.edges,"Edges",1000)){
          c.object(edge);
          const consumer=c.text(edge.consumer,"Consumer");
          const provider=c.text(edge.provider,"Provider");
          if(!reverse.has(provider)) reverse.set(provider,new Set());
          reverse.get(provider).add(consumer);
        }
        const changed=c.list(input.changed,"Changed").map(node=>c.text(node,"Node"));
        c.unique(changed,"Changed nodes");
        const visited=new Map(changed.map(node=>[node,{node,distance:0,via:null}]));
        const queue=[...changed];
        for(let i=0;i<queue.length;i++){
          const node=queue[i];
          for(const dependent of reverse.get(node)||[]){
            if(visited.has(dependent)) continue;
            visited.set(dependent,{node:dependent,distance:visited.get(node).distance+1,via:node});
            queue.push(dependent);
          }
        }
        return {impacted:[...visited.values()].filter(row=>row.distance>0),changed};
      }
    },
    {
      id: "consumer-coverage",
      title: "Consumer contract coverage",
      description: "List consumer expectations missing from supplied verification evidence.",
      group: "Dependencies",
      example: {
        "expected": [
          {
            "consumer": "web",
            "contract": "orders"
          },
          {
            "consumer": "mobile",
            "contract": "orders"
          }
        ],
        "verified": [
          {
            "consumer": "web",
            "contract": "orders"
          }
        ]
      },
      run(input) {
        c.fields(input,["expected","verified"]);
        function pair(row){
          c.object(row);
          return [c.text(row.consumer,"Consumer"),c.text(row.contract,"Contract")];
        }
        const actual=new Set(c.list(input.verified,"Verified").map(row=>JSON.stringify(pair(row))));
        const seen=new Set();
        const rows=[];
        for(const item of c.list(input.expected,"Expected")){
          const [consumer,contract]=pair(item);
          const id=JSON.stringify([consumer,contract]);
          if(seen.has(id)) c.fail("Duplicate expected pair.");
          seen.add(id);
          rows.push({consumer,contract,verified:actual.has(id)});
        }
        return {rows,missing:rows.filter(row=>!row.verified),coverage:rows.length?c.round(rows.filter(row=>row.verified).length/rows.length*100):null};
      }
    },
    {
      id: "dependency-cycle",
      title: "Dependency cycle review",
      description: "Find one cycle if a directed service graph is cyclic.",
      group: "Dependencies",
      example: {
        "edges": [
          {
            "consumer": "a",
            "provider": "b"
          },
          {
            "consumer": "b",
            "provider": "a"
          }
        ]
      },
      run(input) {
        c.fields(input,["edges"]);
        const graph=new Map();
        for(const edge of c.list(input.edges,"Edges",500)){
          c.object(edge);
          const from=c.text(edge.consumer,"Consumer"),to=c.text(edge.provider,"Provider");
          if(!graph.has(from)) graph.set(from,new Set());
          if(!graph.has(to)) graph.set(to,new Set());
          graph.get(from).add(to);
        }
        const active=new Set(),done=new Set(),path=[];
        let cycle=[];
        function visit(node){
          if(active.has(node)){
            cycle=[...path.slice(path.indexOf(node)),node];
            return true;
          }
          if(done.has(node)) return false;
          active.add(node);
          path.push(node);
          for(const next of graph.get(node)) if(visit(next)) return true;
          path.pop();
          active.delete(node);
          done.add(node);
          return false;
        }
        for(const node of graph.keys()) if(visit(node)) break;
        return {cyclic:cycle.length>0,cycle,nodes:graph.size};
      }
    },
    {
      id: "version-sunset",
      title: "API version sunset review",
      description: "Compare version retirement dates and registered consumer usage.",
      group: "Dependencies",
      example: {
        "asOf": "2026-12-30",
        "versions": [
          {
            "version": "v1",
            "sunset": "2026-12-31",
            "consumers": [
              "web"
            ]
          },
          {
            "version": "v2",
            "sunset": null,
            "consumers": [
              "mobile"
            ]
          }
        ]
      },
      run(input) {
        c.fields(input,["asOf","versions"]);
        function date(value){
          c.text(value,"Date",10);
          if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) c.fail("Invalid date.");
          const date=new Date(value+"T00:00:00Z");
          if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value) c.fail("Invalid date.");
          return date.getTime();
        }
        const now=date(input.asOf);
        const seen=new Set();
        const rows=c.list(input.versions,"Versions").map(version=>{
          c.object(version);
          const id=c.text(version.version,"Version");
          if(seen.has(id)) c.fail("Duplicate version.");
          seen.add(id);
          const consumers=c.list(version.consumers,"Consumers").map(value=>c.text(value,"Consumer"));
          c.unique(consumers,"Consumers");
          if(version.sunset===null) return {version:id,state:"active",days:null,consumers,blocked:false};
          const days=(date(version.sunset)-now)/86400000;
          const state=days<0?"retired":days<=30?"near sunset":"scheduled";
          return {version:id,state,days,consumers,blocked:days<=0&&consumers.length>0};
        });
        return {rows,blocked:rows.filter(row=>row.blocked).map(row=>row.version)};
      }
    },
  ];
});
