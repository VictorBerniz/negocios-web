/* Barra de compra fija en móvil: aparece al pasar el primer bloque y se esconde cuando ya se ve el precio o el pie. */
(function(){var b=document.getElementById("cta-fija");if(!b||!("IntersectionObserver" in window))return;
var ocultar={hero:true,precio:false,foot:false};
function pinta(){b.classList.toggle("ver",!ocultar.hero&&!ocultar.precio&&!ocultar.foot)}
function mira(el,k){if(!el)return;new IntersectionObserver(function(es){ocultar[k]=es[0].isIntersecting;pinta()}).observe(el)}
mira(document.querySelector(".hero .btns"),"hero");mira(document.getElementById("precio"),"precio");mira(document.querySelector("footer"),"foot");
b.addEventListener("click",function(){b.classList.remove("ver")});
ocultar.hero=false;pinta();
})();
