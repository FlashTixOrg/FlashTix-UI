<#-- Page frame for every Keycloak login screen. The macro signature is the one of the base theme. -->
<#macro registrationLayout bodyClass="" displayInfo=false displayMessage=true displayRequiredFields=false>
<#local heading><#nested "header"></#local>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="robots" content="noindex, nofollow">
    <#list properties.meta?split(' ') as meta>
        <meta name="${meta?split('==')[0]}" content="${meta?split('==')[1]}">
    </#list>
    <title>${heading} | FlashTix</title>
    <link rel="icon" href="${url.resourcesPath}/img/favicon.svg" type="image/svg+xml">
    <script>document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';</script>
    <#list properties.styles?split(' ') as style>
        <link rel="stylesheet" href="${url.resourcesPath}/${style}">
    </#list>
    <#if scripts??>
        <#list scripts as script>
            <script src="${script}"></script>
        </#list>
    </#if>
    <#if authenticationSession??>
        <script type="module">
            import { checkCookiesAndSetTimer } from "${url.resourcesPath}/js/authChecker.js";
            checkCookiesAndSetTimer("${authenticationSession.authSessionId}", "${authenticationSession.tabId}", "${url.ssoLoginInOtherTabsUrl?no_esc}");
        </script>
    </#if>
</head>
<body>
    <header class="stage">
        <#if client?? && client.baseUrl?has_content>
            <a class="wordmark" href="${client.baseUrl}" aria-label="FlashTix, back to events"><@wordmark/></a>
        <#else>
            <span class="wordmark"><@wordmark/></span>
        </#if>
        <p>Your tickets, your place in the queue and your bookings, in one account.</p>
        <svg class="art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <circle class="a" cx="260" cy="300" r="250"/><circle class="b" cx="260" cy="300" r="200"/>
            <circle class="a" cx="260" cy="300" r="150"/><circle class="b" cx="260" cy="300" r="100"/>
            <circle class="a" cx="260" cy="300" r="50"/>
        </svg>
    </header>
    <main>
        <div class="card">
            <h1 id="kc-page-title">${heading}</h1>
            <#if auth?has_content && auth.showUsername() && !auth.showResetCredentials()>
                <#nested "show-username">
                <p class="who">${auth.attemptedUsername} <a id="reset-login" href="${url.loginRestartFlowUrl}">${msg("restartLoginTooltip")}</a></p>
            </#if>
            <#if displayMessage && message?has_content && (message.type != 'warning' || !isAppInitiatedAction??)>
                <p class="notice ${message.type}" role="${(message.type = 'error')?then('alert', 'status')}">${kcSanitize(message.summary)?no_esc}</p>
            </#if>
            <#nested "form">
            <#if auth?has_content && auth.showTryAnotherWayLink()>
                <form action="${url.loginAction}" method="post">
                    <input type="hidden" name="tryAnotherWay" value="on">
                    <button class="btn btn-quiet" type="submit">${msg("doTryAnotherWay")}</button>
                </form>
            </#if>
            <#nested "socialProviders">
            <#if displayInfo>
                <div class="info"><#nested "info"></div>
            </#if>
        </div>
    </main>
</body>
</html>
</#macro>

<#macro wordmark>
<svg viewBox="0 0 32 24" aria-hidden="true"><path class="stub" d="M1 1h30v7a4 4 0 0 0 0 8v7H1v-7a4 4 0 0 0 0-8z"/><path class="f" d="M9 5h14v4h-7.5v2.5H21v4h-5.5V19H10z"/></svg><span class="wide">Flash</span><span class="narrow">Tix</span>
</#macro>

<#-- One labelled field with its error. `errors` lists the Keycloak error keys that belong to it. -->
<#macro field name label type="text" value="" autocomplete="" errors=[name] showError=true autofocus=false hint="">
    <#local failed = false>
    <#list errors as key><#if messagesPerField.existsError(key)><#local failed = true></#if></#list>
    <#local described = (hint?has_content)?then(name + "-hint ", "") + (failed && showError)?then(name + "-error", "")>
    <div class="field">
        <label class="label" for="${name}">${label}</label>
        <#if hint?has_content><p class="hint" id="${name}-hint">${hint}</p></#if>
        <div class="reveal">
            <input class="input" id="${name}" name="${name}" type="${type}" value="${value}" autocomplete="${autocomplete}" required
                <#if autofocus>autofocus</#if> <#if failed>aria-invalid="true"</#if>
                <#if described?has_content>aria-describedby="${described?trim}"</#if>>
            <#if type = "password">
                <button class="reveal-btn" type="button" aria-label="${msg('showPassword')}" aria-controls="${name}" data-password-toggle
                    data-icon-show="eye" data-icon-hide="eye eye-off" data-label-show="${msg('showPassword')}" data-label-hide="${msg('hidePassword')}"><i class="eye" aria-hidden="true"></i></button>
            </#if>
        </div>
        <#if failed && showError>
            <#list errors as key><#if messagesPerField.existsError(key)>
                <p class="field-error" id="${name}-error" role="alert">${kcSanitize(messagesPerField.get(key))?no_esc}</p>
                <#break>
            </#if></#list>
        </#if>
    </div>
</#macro>
