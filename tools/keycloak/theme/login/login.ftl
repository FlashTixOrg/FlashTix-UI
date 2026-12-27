<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('username','password') displayInfo=realm.password && realm.registrationAllowed && !registrationDisabled??; section>
    <#if section = "header">
        ${msg("loginAccountTitle")}
    <#elseif section = "form" && realm.password>
        <form id="kc-form-login" action="${url.loginAction}" method="post">
            <#if !usernameHidden??>
                <@layout.field name="username" label=msg("email") value=(login.username!'') autocomplete="username" errors=["username", "password"] showError=false autofocus=true/>
            </#if>
            <@layout.field name="password" label=msg("password") type="password" autocomplete="current-password" errors=["username", "password"] showError=false/>
            <#if messagesPerField.existsError('username','password')>
                <p class="notice error" role="alert">${kcSanitize(messagesPerField.getFirstError('username','password'))?no_esc}</p>
            </#if>
            <#if realm.rememberMe && !usernameHidden??>
                <label class="check"><input name="rememberMe" type="checkbox" <#if login.rememberMe??>checked</#if>> ${msg("rememberMe")}</label>
            </#if>
            <#if realm.resetPasswordAllowed>
                <p><a href="${url.loginResetCredentialsUrl}">${msg("doForgotPassword")}</a></p>
            </#if>
            <input type="hidden" name="credentialId" <#if auth.selectedCredential?has_content>value="${auth.selectedCredential}"</#if>>
            <button class="btn" id="kc-login" type="submit">${msg("doLogIn")}</button>
        </form>
        <script type="module" src="${url.resourcesPath}/js/passwordVisibility.js"></script>
    <#elseif section = "socialProviders" && realm.password && social.providers??>
        <ul class="social">
            <#list social.providers as p>
                <li><a class="btn btn-quiet" id="social-${p.alias}" href="${p.loginUrl}">${p.displayName!}</a></li>
            </#list>
        </ul>
    <#elseif section = "info">
        <p>${msg("noAccount")} <a href="${url.registrationUrl}">${msg("doRegister")}</a></p>
    </#if>
</@layout.registrationLayout>
