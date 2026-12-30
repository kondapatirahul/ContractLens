(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "fixture-match",
      title: "Fixture matcher",
      description: "Find exact method and path matches with ambiguity reporting.",
      group: "Mock fixtures",
      example: {
        "request": {
          "method": "GET",
          "path": "/orders"
        },
        "fixtures": [
          {
            "id": "orders",
            "method": "GET",
            "path": "/orders",
            "status": 200
          }
        ]
      },
      run(input) {
        c.fields(input,["request","fixtures"]);
        const request=c.object(input.request,"Request");
        const method=c.text(request.method,"Method").toUpperCase();
        const path=c.text(request.path,"Path");
        if(!path.startsWith("/")) c.fail("Path must be relative.");
        const ids=new Set();
        const matches=[];
        for(const fixture of c.list(input.fixtures,"Fixtures")){
          c.object(fixture);
          const id=c.text(fixture.id,"Fixture ID");
          if(ids.has(id)) c.fail("Duplicate fixture ID.");
          ids.add(id);
          const candidate=c.text(fixture.method,"Method").toUpperCase();
          const target=c.text(fixture.path,"Path");
          if(!target.startsWith("/")) c.fail("Path must be relative.");
          const status=c.integer(fixture.status,"Status",100,599);
          if(candidate===method&&target===path) matches.push({id,status});
        }
        return {state:matches.length===0?"missing":matches.length===1?"matched":"ambiguous",matches};
      }
    },
    {
      id: "fixture-body-review",
      title: "Response fixture body review",
      description: "Identify bodies attached to statuses that cannot have a response body.",
      group: "Mock fixtures",
      example: {
        "fixtures": [
          {
            "id": "delete",
            "status": 204,
            "body": {
              "ok": true
            }
          }
        ]
      },
      run(input) {
        c.fields(input,["fixtures"]);
        const reviewed=c.list(input.fixtures,"Fixtures").map(fixture=>{
          c.object(fixture);
          const id=c.text(fixture.id,"Fixture ID");
          const status=c.integer(fixture.status,"Status",100,599);
          const method=fixture.method===undefined?"GET":c.text(fixture.method,"Method").toUpperCase();
          const forbidden=method==="HEAD"||status<200||[204,205,304].includes(status);
          const hasBody=c.own(fixture,"body")&&fixture.body!==null&&fixture.body!=="";
          return {id,status,method,bodyAllowed:!forbidden,violation:forbidden&&hasBody};
        });
        return {reviewed,violations:reviewed.filter(row=>row.violation).map(row=>row.id)};
      }
    },
    {
      id: "fixture-coverage",
      title: "Mock coverage matrix",
      description: "Compare endpoint requirements with mock status variants.",
      group: "Mock fixtures",
      example: {
        "required": [
          {
            "route": "GET /orders",
            "statuses": [
              200,
              401
            ]
          }
        ],
        "fixtures": [
          {
            "route": "GET /orders",
            "status": 200
          }
        ]
      },
      run(input) {
        c.fields(input,["required","fixtures"]);
        const observed=new Map();
        for(const fixture of c.list(input.fixtures,"Fixtures")){
          c.object(fixture);
          const route=c.text(fixture.route,"Route");
          if(!observed.has(route)) observed.set(route,new Set());
          observed.get(route).add(c.integer(fixture.status,"Status",100,599));
        }
        const rows=[];
        const requiredRoutes=new Set();
        for(const requirement of c.list(input.required,"Requirements")){
          c.object(requirement);
          const route=c.text(requirement.route,"Route");
          if(requiredRoutes.has(route)) c.fail("Duplicate requirement route.");
          requiredRoutes.add(route);
          const statuses=c.list(requirement.statuses,"Statuses",100);
          c.unique(statuses,"Statuses");
          const actual=observed.get(route)||new Set();
          const covered=statuses.filter(status=>actual.has(c.integer(status,"Status",100,599)));
          rows.push({route,covered,missing:statuses.filter(status=>!actual.has(status)),extra:[...actual].filter(status=>!statuses.includes(status)).sort((a,b)=>a-b)});
        }
        return {rows,unrequested:[...observed.keys()].filter(route=>!requiredRoutes.has(route)),missing:rows.reduce((sum,row)=>sum+row.missing.length,0)};
      }
    },
  ];
});
