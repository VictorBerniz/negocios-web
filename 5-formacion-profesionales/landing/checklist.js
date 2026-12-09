(function(){
var cs=[].slice.call(document.querySelectorAll('.chk input'));
var out=document.getElementById('cuenta');
function act(){var n=cs.filter(function(c){return c.checked}).length;out.textContent=n+' de '+cs.length+' comprobaciones'}
cs.forEach(function(c){c.addEventListener('change',act)});
document.getElementById('limpiar').addEventListener('click',function(){cs.forEach(function(c){c.checked=false});act()});
document.getElementById('imprimir').addEventListener('click',function(){window.print()});
})();
