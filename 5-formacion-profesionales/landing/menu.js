(function(){var d=document.querySelector("details.menu");if(!d)return;var s=d.querySelector("summary");
function sync(){s.setAttribute("aria-expanded",d.open?"true":"false")}
s.setAttribute("aria-controls","menu-panel");d.querySelector(".panel").id="menu-panel";sync();
d.addEventListener("toggle",sync);
d.addEventListener("keydown",function(e){if(e.key==="Escape"&&d.open){d.open=false;s.focus()}});
document.addEventListener("click",function(e){if(d.open&&!d.contains(e.target))d.open=false});
d.querySelectorAll(".panel a").forEach(function(a){a.addEventListener("click",function(){d.open=false})});
})();
