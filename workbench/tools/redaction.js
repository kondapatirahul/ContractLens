(function (root, factory) {
  const c = typeof module !== "undefined" && module.exports ? require("../core") : root.ContractCore;
  const tools = factory(c);
  if (typeof module !== "undefined" && module.exports) module.exports = tools;
  else root.ContractWorkbench.register(tools);
})(globalThis, function (c) {
  "use strict";
  return [
    {
      id: "redact-fields",
      title: "Redact named fields",
      description: "Replace matching field values recursively on a copy.",
      group: "Data privacy",
      example: {
        "document": {
          "token": "example",
          "nested": {
            "Token": "sample",
            "id": 1
          }
        },
        "keys": [
          "token"
        ]
      },
      run(input) {
        c.fields(input,["document","keys"]);
        const keys=new Set(c.list(input.keys,"Keys").map(key=>c.text(key,"Key").toLowerCase()));
        const paths=[];
        function redact(value,path){
          if(Array.isArray(value)) return value.map((item,index)=>redact(item,c.pointer(path,index)));
          if(value!==null&&typeof value==="object"){
            const output=Object.create(null);
            for(const [key,child] of Object.entries(value)){
              const next=c.pointer(path,key);
              if(keys.has(key.toLowerCase())){
                output[key]="[REDACTED]";
                paths.push(next);
              }else output[key]=redact(child,next);
            }
            return output;
          }
          return value;
        }
        return {document:redact(input.document,""),paths,count:paths.length};
      }
    },
    {
      id: "credential-key-review",
      title: "Credential key review",
      description: "Report paths of common credential fields without reporting values; this is not a secret scanner.",
      group: "Data privacy",
      example: {
        "document": {
          "access_token": "synthetic",
          "profile": {
            "email": "demo@example.test"
          }
        }
      },
      run(input) {
        c.fields(input,["document"]);
        const names=new Set(["authorization","password","passwd","access_token","refresh_token","api_key","apikey","client_secret","private_key","secret","token"]);
        const findings=[];
        function review(value,path){
          if(Array.isArray(value)){
            value.forEach((item,index)=>review(item,c.pointer(path,index)));
          }else if(value!==null&&typeof value==="object"){
            for(const [key,child] of Object.entries(value)){
              const next=c.pointer(path,key);
              if(names.has(key.toLowerCase())){
                findings.push({path:next,empty:child===null||child===""});
              }else review(child,next);
            }
          }
        }
        review(input.document,"");
        return {findings,count:findings.length};
      }
    },
    {
      id: "field-projection",
      title: "Approved field projection",
      description: "Return only values at explicitly approved JSON Pointer paths.",
      group: "Data privacy",
      example: {
        "document": {
          "id": 1,
          "user": {
            "name": "sample",
            "token": "synthetic"
          }
        },
        "paths": [
          "/id",
          "/user/name"
        ]
      },
      run(input) {
        c.fields(input,["document","paths"]);
        const paths=c.list(input.paths,"Paths",200);
        c.unique(paths,"Paths");
        const included=[];
        const missing=[];
        for(const path of paths){
          const resolved=c.get(input.document,path);
          if(resolved.found){
            if(resolved.value!==null&&typeof resolved.value==="object") c.fail("Projection allows only scalar values.");
            included.push({path,value:resolved.value});
          }else missing.push(path);
        }
        return {included,missing};
      }
    },
    {
      id: "header-redaction",
      title: "Sensitive header redaction",
      description: "Redact credentials and cookies from a list of header pairs while preserving duplicates and order.",
      group: "Data privacy",
      example: {
        "headers": [
          {
            "name": "Authorization",
            "value": "synthetic"
          },
          {
            "name": "Accept",
            "value": "application/json"
          },
          {
            "name": "Set-Cookie",
            "value": "session=example"
          }
        ],
        "additional": [
          "x-internal-key"
        ]
      },
      run(input) {
        c.fields(input,["headers","additional"]);
        const sensitive=new Set(["authorization","proxy-authorization","cookie","set-cookie","x-api-key"]);
        function headerName(value){
          const name=c.text(value,"Header name",200);
          if(!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) c.fail("Invalid header name.");
          return name.toLowerCase();
        }
        for(const name of c.list(input.additional,"Additional sensitive headers")) sensitive.add(headerName(name));
        const redacted=[];
        const headers=c.list(input.headers,"Headers").map((header,index)=>{
          c.object(header);
          const lower=headerName(header.name);
          const value=c.text(header.value,"Header value",10000,true);
          if(/[\r\n]/.test(value)) c.fail("Header value contains a line break.");
          if(sensitive.has(lower)){
            redacted.push({index,name:header.name});
            return {name:header.name,value:"[REDACTED]"};
          }
          return {name:header.name,value};
        });
        return {headers,redacted,count:redacted.length};
      }
    },
  ];
});
