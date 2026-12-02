import"./chunk-YFYWVZW2.js";import"./chunk-RR4BKVF3.js";import"./chunk-ZNLNQJA2.js";import"./chunk-RI24VZ65.js";import"./chunk-SWNTJ2UJ.js";import"./chunk-6WMHAN4L.js";import"./chunk-Q23DBHML.js";import{C as a,M as p,t as c,w as m}from"./chunk-6MJWIXWI.js";import"./chunk-IV5FR2YO.js";import"./chunk-GN6FCOCU.js";import"./chunk-JYSNW66W.js";import"./chunk-PEYBC5GQ.js";import"./chunk-JG6YPVA3.js";import"./chunk-YUEIVRSE.js";import"./chunk-JTYV7RXW.js";import"./chunk-GOF7ZNZS.js";var w=c`
  :host > wui-flex:first-child {
    height: 500px;
    overflow-y: auto;
    overflow-x: hidden;
    scrollbar-width: none;
  }

  :host > wui-flex:first-child::-webkit-scrollbar {
    display: none;
  }
`;var u=function(o,e,i,r){var l=arguments.length,t=l<3?e:r===null?r=Object.getOwnPropertyDescriptor(e,i):r,n;if(typeof Reflect=="object"&&typeof Reflect.decorate=="function")t=Reflect.decorate(o,e,i,r);else for(var f=o.length-1;f>=0;f--)(n=o[f])&&(t=(l<3?n(t):l>3?n(e,i,t):n(e,i))||t);return l>3&&t&&Object.defineProperty(e,i,t),t},s=class extends a{render(){return m`
      <wui-flex flexDirection="column" .padding=${["0","3","3","3"]} gap="3">
        <w3m-activity-list page="activity"></w3m-activity-list>
      </wui-flex>
    `}};s.styles=w;s=u([p("w3m-transactions-view")],s);export{s as W3mTransactionsView};
