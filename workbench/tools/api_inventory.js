(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "openapi-inventory",
      title: "OpenAPI operation inventory",
      description: "Extract methods, paths, operation IDs, status codes and security declarations from supplied OpenAPI JSON. Does not resolve references.",
      group: "API governance",
      example: {
        "document": {
          "openapi": "3.0.3",
          "paths": {
            "/orders": {
              "get": {
                "operationId": "listOrders",
                "responses": {
                  "200": {}
                }
              }
            }
          }
        }
      },
      run(input) {
        const doc=c.object(input.document,"OpenAPI document");
        const paths=c.object(doc.paths,"Paths"),operations=[];
        const methods=["get","put","post","delete","options","head","patch","trace"];
        for(const [path,entry] of Object.entries(paths)){
         if(!path.startsWith("/"))c.fail("Path must begin with slash.");
         c.object(entry,"Path item");
         for(const method of methods){
          if(!c.own(entry,method))continue;
          const operation=c.object(entry[method],"Operation");
          const responses=c.object(operation.responses??{},"Responses");
          operations.push({method:method.toUpperCase(),path,operationId:typeof operation.operationId==="string"?operation.operationId:null,statuses:Object.keys(responses).sort(),explicitSecurity:c.own(operation,"security"),deprecated:operation.deprecated===true});
         }
        }
        return {operations,total:operations.length,methods:c.countBy(operations,row=>row.method),missingOperationId:operations.filter(row=>!row.operationId).length};
      }
    },
    {
      id: "endpoint-duplicates",
      title: "Endpoint duplicate analysis",
      description: "Normalize parameter names in route templates and detect duplicate method-and-path signatures.",
      group: "API governance",
      example: {
        "endpoints": [
          {
            "method": "GET",
            "path": "/users/{id}"
          },
          {
            "method": "get",
            "path": "/users/{userId}"
          }
        ]
      },
      run(input) {
        const endpoints=c.list(input.endpoints,"Endpoints",2000);
        const signatures=new Map();
        for(const [index,row] of endpoints.entries()){
         const method=c.text(row.method,"Method",12).toUpperCase();
         const path=c.text(row.path,"Path",1000);
         if(!path.startsWith("/")||path.includes("?")||path.includes("#"))c.fail("Endpoint must be a path template.");
         const normalized=path.replace(/\{[^{}]+\}/g,"{}");
         const signature=method+" "+normalized;
         const indices=signatures.get(signature)||[];
         indices.push(index);signatures.set(signature,indices);
        }
        const duplicates=[...signatures].filter(([,indices])=>indices.length>1).map(([signature,indices])=>({signature,indices}));
        return {endpoints:endpoints.length,unique:signatures.size,duplicates};
      }
    },
    {
      id: "operation-coverage",
      title: "Endpoint test coverage matrix",
      description: "Match endpoint IDs with test definitions and flag missing success or error scenarios.",
      group: "API governance",
      example: {
        "endpoints": [
          "listOrders",
          "createOrder"
        ],
        "tests": [
          {
            "endpoint": "listOrders",
            "status": 200
          },
          {
            "endpoint": "listOrders",
            "status": 404
          }
        ]
      },
      run(input) {
        const endpoints=c.list(input.endpoints,"Endpoint IDs",1000).map(value=>c.text(value,"Endpoint ID",200));
        c.unique(endpoints,"Endpoint IDs");
        const tests=c.list(input.tests,"Tests",3000);
        for(const row of tests){c.object(row);c.text(row.endpoint,"Endpoint ID",200);c.integer(row.status,"Status",100,599);}
        const rows=endpoints.map(id=>{
         const matching=tests.filter(row=>row.endpoint===id);
         return {id,tests:matching.length,success:matching.some(row=>row.status>=200&&row.status<300),error:matching.some(row=>row.status>=400)};
        });
        return {rows,covered:rows.filter(row=>row.tests>0).length,complete:rows.filter(row=>row.success&&row.error).length,coverage:c.ratio(rows.filter(row=>row.tests>0).length,rows.length),unknownTests:tests.filter(row=>!endpoints.includes(row.endpoint)).length};
      }
    },
  ];
});
