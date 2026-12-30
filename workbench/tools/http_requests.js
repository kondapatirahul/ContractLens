(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "request-lint",
      title: "Offline request lint",
      description: "Validate method, URL, body presence and basic request header policy without sending a request.",
      group: "HTTP diagnostics",
      example: {
        "method": "POST",
        "url": "https://example.test/orders",
        "headers": {
          "content-type": "application/json"
        },
        "body": {
          "id": 1
        }
      },
      run(input) {
        const issues=[];
        const method=c.text(input.method,"Method",12).toUpperCase();
        if(!["GET","HEAD","POST","PUT","PATCH","DELETE","OPTIONS"].includes(method))issues.push("Unsupported method");
        let url;
        try{url=new URL(c.text(input.url,"URL",4000));}catch{c.fail("Invalid absolute URL.");}
        if(!["http:","https:"].includes(url.protocol))issues.push("URL must use HTTP or HTTPS");
        if(url.username||url.password)issues.push("Embedded credentials are not allowed");
        if(url.hash)issues.push("URL fragment is not sent to the server");
        const headers=c.object(input.headers??{},"Headers");
        const names=Object.keys(headers).map(key=>key.toLowerCase());
        if(new Set(names).size!==names.length)issues.push("Duplicate header names");
        if(["GET","HEAD"].includes(method)&&c.own(input,"body"))issues.push("GET or HEAD body requires review");
        if(c.own(input,"body")&&!names.includes("content-type"))issues.push("JSON body is missing Content-Type");
        return {method,protocol:url.protocol,issues,valid:issues.length===0};
      }
    },
    {
      id: "header-audit",
      title: "Request header syntax audit",
      description: "Check names, control characters and duplicate case-insensitive names; return names only.",
      group: "HTTP diagnostics",
      example: {
        "headers": [
          {
            "name": "Accept",
            "value": "application/json"
          },
          {
            "name": "accept",
            "value": "*/*"
          }
        ]
      },
      run(input) {
        const headers=c.list(input.headers,"Header entries",200);
        const findings=[],seen=new Set();
        for(const [index,row] of headers.entries()){
         c.object(row);
         const name=c.text(row.name,"Header name",100,true);
         const value=c.text(row.value,"Header value",4000,true);
         const normalized=name.toLowerCase();
         if(!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name))findings.push({index,name,issue:"Invalid name"});
         if(/[\u0000-\u001f\u007f]/.test(value))findings.push({index,name,issue:"Control character in value"});
         if(seen.has(normalized))findings.push({index,name,issue:"Duplicate name"});
         seen.add(normalized);
         if(["host","cookie","content-length","origin","referer"].includes(normalized))findings.push({index,name,issue:"Browser-controlled header"});
        }
        return {headers:headers.length,findings,valid:!findings.length};
      }
    },
    {
      id: "query-shape",
      title: "URL query shape analysis",
      description: "Inventory parameter names, repeated names and empty values without returning query values.",
      group: "HTTP diagnostics",
      example: {
        "url": "https://example.test/items?id=1&id=2&search="
      },
      run(input) {
        let url;
        try{url=new URL(c.text(input.url,"URL",8000));}catch{c.fail("Invalid absolute URL.");}
        if(!["http:","https:"].includes(url.protocol)||url.username||url.password)c.fail("Use HTTP(S) without credentials.");
        const groups=new Map();
        for(const [name,value] of url.searchParams){
         const row=groups.get(name)||{name,count:0,empty:0};
         row.count++;
         if(!value)row.empty++;
         groups.set(name,row);
        }
        const parameters=[...groups.values()];
        return {parameters,total:parameters.reduce((sum,row)=>sum+row.count,0),repeated:parameters.filter(row=>row.count>1).map(row=>row.name),empty:parameters.filter(row=>row.empty>0).map(row=>row.name),fragmentPresent:!!url.hash};
      }
    },
  ];
});
